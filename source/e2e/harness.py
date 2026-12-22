"""Zero-dependency (stdlib + Playwright) E2E test harness for 三磚益智.

Provides:
- StaticSiteServer: ephemeral ThreadingHTTPServer serving the target build
- PeerLoopbackBroker: pure-stdlib RFC 6455 WebSocket relay with namespace isolation
- E2EHarness / TestSession / PeerPage: shared Chromium Browser, isolated
  BrowserContext per peer, deterministic MediaStream/QR controls, and clean teardown
- @e2e_test registry decorator
"""

from __future__ import annotations

import atexit
import base64
import functools
import hashlib
import http.server
import json
import os
import signal
import socket
import struct
import threading
import time
import urllib.parse
import uuid
from dataclasses import dataclass
from pathlib import Path
from typing import Any, Callable, Dict, List, Optional, Sequence, Tuple

from playwright.sync_api import Browser, BrowserContext, Page, Playwright, Route, sync_playwright


REPO_ROOT = Path(__file__).resolve().parents[2]
E2E_DIR = Path(__file__).resolve().parent
PEER_LOOPBACK_JS_PATH = E2E_DIR / "peer_loopback.js"

DESKTOP_VIEWPORT: Dict[str, int] = {"width": 1280, "height": 800}
MOBILE_VIEWPORT: Dict[str, int] = {"width": 390, "height": 844}

_WS_GUID = "258EAFA5-E914-47DA-95CA-C5AB0DC85B11"


# =============================================================================
# 1. Test Registry
# =============================================================================

@dataclass(frozen=True)
class TestCase:
    id: str
    tier: int
    title: str
    fn: Callable[["TestSession"], None]
    module: str


_REGISTRY: List[TestCase] = []
_REGISTRY_BY_ID: Dict[str, TestCase] = {}


def e2e_test(tier: int, id: str, title: str):
    """Register an opaque-box E2E test function."""
    def decorator(fn: Callable[["TestSession"], None]):
        tc = TestCase(id=id, tier=tier, title=title, fn=fn, module=fn.__module__)
        if id in _REGISTRY_BY_ID:
            idx = next(i for i, existing in enumerate(_REGISTRY) if existing.id == id)
            _REGISTRY[idx] = tc
        else:
            _REGISTRY.append(tc)
        _REGISTRY_BY_ID[id] = tc
        return fn
    return decorator


def get_registered_tests(
    tiers: Optional[Sequence[int]] = None,
    filter_substr: Optional[str] = None,
) -> List[TestCase]:
    tier_set = set(tiers) if tiers is not None else None
    needle = (filter_substr or "").strip().lower()
    out: List[TestCase] = []
    for tc in _REGISTRY:
        if tier_set is not None and tc.tier not in tier_set:
            continue
        if needle:
            hay = f"{tc.id} {tc.title} {tc.fn.__name__} {tc.module}".lower()
            if needle not in hay:
                continue
        out.append(tc)
    return out


# =============================================================================
# 2. Target Resolution & Local Static HTTP Server
# =============================================================================

@dataclass
class TargetSpec:
    kind: str  # "local" | "http" | "file"
    root_dir: Optional[Path]
    entry_rel: str
    direct_url: Optional[str]
    file_url: Optional[str]


def resolve_target(target_arg: Optional[str] = None) -> TargetSpec:
    if not target_arg:
        entry = (REPO_ROOT / "index.html").resolve()
        return TargetSpec(
            kind="local",
            root_dir=REPO_ROOT.resolve(),
            entry_rel="index.html",
            direct_url=None,
            file_url=entry.as_uri(),
        )
    if target_arg.startswith(("http://", "https://")):
        return TargetSpec(
            kind="http",
            root_dir=None,
            entry_rel="",
            direct_url=target_arg,
            file_url=None,
        )
    if target_arg.startswith("file://"):
        return TargetSpec(
            kind="file",
            root_dir=None,
            entry_rel="",
            direct_url=target_arg,
            file_url=target_arg,
        )
    p = Path(target_arg).expanduser().resolve()
    if p.is_dir():
        entry = (p / "index.html").resolve()
        return TargetSpec(
            kind="local",
            root_dir=p,
            entry_rel="index.html",
            direct_url=None,
            file_url=entry.as_uri() if entry.exists() else None,
        )
    if p.is_file():
        return TargetSpec(
            kind="local",
            root_dir=p.parent,
            entry_rel=p.name,
            direct_url=None,
            file_url=p.as_uri(),
        )
    raise FileNotFoundError(f"E2E target does not exist: {target_arg}")


class _QuietHandler(http.server.SimpleHTTPRequestHandler):
    def log_message(self, format: str, *args: Any) -> None:
        return

    def end_headers(self) -> None:
        self.send_header("Cache-Control", "no-store")
        super().end_headers()


class StaticSiteServer:
    """Ephemeral local ThreadingHTTPServer bound to 127.0.0.1:0."""

    def __init__(self, root_dir: Path) -> None:
        self.root_dir = root_dir
        handler_cls = functools.partial(_QuietHandler, directory=str(root_dir))
        self._httpd = http.server.ThreadingHTTPServer(("127.0.0.1", 0), handler_cls)
        self._httpd.daemon_threads = True
        self.port: int = self._httpd.server_address[1]
        self._thread = threading.Thread(
            target=self._httpd.serve_forever,
            kwargs={"poll_interval": 0.2},
            name=f"e2e-static-{self.port}",
            daemon=True,
        )
        self._stopped = False

    def start(self) -> None:
        self._thread.start()

    def url_for(self, rel_path: str = "index.html", query: str = "") -> str:
        rel = rel_path.lstrip("/")
        q = query if (not query or query.startswith("?")) else f"?{query}"
        return f"http://127.0.0.1:{self.port}/{rel}{q}"

    def stop(self) -> None:
        if self._stopped:
            return
        self._stopped = True
        try:
            self._httpd.shutdown()
        except Exception:
            pass
        try:
            self._httpd.server_close()
        except Exception:
            pass


# =============================================================================
# 3. Pure-Stdlib RFC 6455 WebSocket PeerJS Loopback Broker
# =============================================================================

class _WsClient:
    def __init__(self, sock: socket.socket, ns: str) -> None:
        self.sock = sock
        self.ns = ns
        self.peer_ids: set[str] = set()
        self._send_lock = threading.Lock()
        self.closed = False

    def send_json(self, obj: Dict[str, Any]) -> bool:
        if self.closed:
            return False
        payload = json.dumps(obj, separators=(",", ":")).encode("utf-8")
        return self.send_frame(0x1, payload)

    def send_frame(self, opcode: int, payload: bytes) -> bool:
        if self.closed:
            return False
        header = bytearray()
        header.append(0x80 | (opcode & 0x0F))
        length = len(payload)
        if length < 126:
            header.append(length)
        elif length < 65536:
            header.append(126)
            header.extend(struct.pack("!H", length))
        else:
            header.append(127)
            header.extend(struct.pack("!Q", length))
        frame = bytes(header) + payload
        with self._send_lock:
            if self.closed:
                return False
            try:
                self.sock.sendall(frame)
                return True
            except OSError:
                self.closed = True
                return False

    def close(self) -> None:
        if self.closed:
            return
        self.closed = True
        try:
            self.sock.shutdown(socket.SHUT_RDWR)
        except OSError:
            pass
        try:
            self.sock.close()
        except OSError:
            pass


class _NamespaceState:
    def __init__(self) -> None:
        self.peers: Dict[str, _WsClient] = {}
        self.conns: Dict[str, Tuple[str, str]] = {}
        self.calls: Dict[str, Tuple[str, str]] = {}
        self.latency_ms: int = 0
        self.wire_log: List[Dict[str, Any]] = []


class PeerLoopbackBroker:
    """In-process RFC 6455 WebSocket relay supporting multi-context PeerJS loopback."""

    def __init__(self) -> None:
        self._sock = socket.socket(socket.AF_INET, socket.SOCK_STREAM)
        self._sock.setsockopt(socket.SOL_SOCKET, socket.SO_REUSEADDR, 1)
        self._sock.bind(("127.0.0.1", 0))
        self._sock.listen(64)
        self._sock.settimeout(0.5)
        self.port: int = self._sock.getsockname()[1]

        self._lock = threading.Lock()
        self._namespaces: Dict[str, _NamespaceState] = {}
        self._clients: set[_WsClient] = set()
        self._stop_event = threading.Event()
        self._accept_thread = threading.Thread(
            target=self._accept_loop,
            name=f"e2e-ws-broker-{self.port}",
            daemon=True,
        )

    def start(self) -> None:
        self._accept_thread.start()

    def ws_url(self, ns: str) -> str:
        return f"ws://127.0.0.1:{self.port}/?ns={urllib.parse.quote(ns)}"

    def stop(self) -> None:
        if self._stop_event.is_set():
            return
        self._stop_event.set()
        try:
            self._sock.close()
        except OSError:
            pass
        with self._lock:
            clients = list(self._clients)
            self._clients.clear()
            self._namespaces.clear()
        for cl in clients:
            cl.close()

    def _ns(self, name: str) -> _NamespaceState:
        st = self._namespaces.get(name)
        if st is None:
            st = _NamespaceState()
            self._namespaces[name] = st
        return st

    # ---- Test Inspection / Fault Injection APIs ----

    def list_peers(self, ns: str) -> List[str]:
        with self._lock:
            st = self._namespaces.get(ns)
            return sorted(st.peers.keys()) if st else []

    def set_latency(self, ns: str, latency_ms: int) -> None:
        with self._lock:
            self._ns(ns).latency_ms = max(0, int(latency_ms))

    def get_wire_log(self, ns: str) -> List[Dict[str, Any]]:
        with self._lock:
            st = self._namespaces.get(ns)
            return list(st.wire_log) if st else []

    def drop_peer(self, ns: str, peer_id: str) -> None:
        notifications: List[Tuple[_WsClient, Dict[str, Any]]] = []
        with self._lock:
            st = self._namespaces.get(ns)
            if not st:
                return
            owner = st.peers.pop(peer_id, None)
            if owner:
                owner.peer_ids.discard(peer_id)
            notifications = self._collect_peer_teardown_locked(st, peer_id)
        for target, payload in notifications:
            target.send_json(payload)

    def reset(self, ns: str) -> None:
        with self._lock:
            st = self._namespaces.pop(ns, None)
            clients = [c for c in self._clients if c.ns == ns]
            for c in clients:
                self._clients.discard(c)
        if st:
            for c in clients:
                c.close()

    # ---- Socket Acceptor & RFC 6455 Framing ----

    def _accept_loop(self) -> None:
        while not self._stop_event.is_set():
            try:
                conn, _addr = self._sock.accept()
            except socket.timeout:
                continue
            except OSError:
                break
            t = threading.Thread(
                target=self._handle_socket,
                args=(conn,),
                daemon=True,
            )
            t.start()

    @staticmethod
    def _recv_exact(sock: socket.socket, n: int) -> Optional[bytes]:
        buf = bytearray()
        while len(buf) < n:
            try:
                chunk = sock.recv(n - len(buf))
            except socket.timeout:
                continue
            except OSError:
                return None
            if not chunk:
                return None
            buf.extend(chunk)
        return bytes(buf)

    def _read_ws_message(self, sock: socket.socket) -> Optional[Tuple[int, bytes]]:
        fragments: List[bytes] = []
        msg_opcode: Optional[int] = None
        while not self._stop_event.is_set():
            head = self._recv_exact(sock, 2)
            if head is None:
                return None
            b1, b2 = head[0], head[1]
            fin = (b1 & 0x80) != 0
            opcode = b1 & 0x0F
            masked = (b2 & 0x80) != 0
            length = b2 & 0x7F
            if length == 126:
                ext = self._recv_exact(sock, 2)
                if ext is None:
                    return None
                length = struct.unpack("!H", ext)[0]
            elif length == 127:
                ext = self._recv_exact(sock, 8)
                if ext is None:
                    return None
                length = struct.unpack("!Q", ext)[0]
            mask_key = self._recv_exact(sock, 4) if masked else None
            if masked and mask_key is None:
                return None
            payload = self._recv_exact(sock, length) if length > 0 else b""
            if payload is None:
                return None
            if masked and mask_key is not None and payload:
                unmasked = bytearray(length)
                for i in range(length):
                    unmasked[i] = payload[i] ^ mask_key[i & 3]
                payload = bytes(unmasked)

            # Control frames (Close/Ping/Pong)
            if opcode in (0x8, 0x9, 0xA):
                return (opcode, payload)

            if opcode != 0x0:
                msg_opcode = opcode
                fragments = [payload]
            else:
                fragments.append(payload)

            if fin:
                return (msg_opcode if msg_opcode is not None else 0x1, b"".join(fragments))
        return None

    def _handle_socket(self, sock: socket.socket) -> None:
        sock.settimeout(0.5)
        client: Optional[_WsClient] = None
        try:
            # Read HTTP upgrade headers
            req = bytearray()
            while b"\r\n\r\n" not in req and len(req) < 16384:
                try:
                    chunk = sock.recv(4096)
                except socket.timeout:
                    if self._stop_event.is_set():
                        return
                    continue
                if not chunk:
                    return
                req.extend(chunk)
            header_end = req.find(b"\r\n\r\n")
            if header_end < 0:
                return
            header_text = req[:header_end].decode("utf-8", errors="replace")
            lines = header_text.split("\r\n")
            if not lines:
                return
            parts = lines[0].split(" ")
            path = parts[1] if len(parts) >= 2 else "/"
            parsed = urllib.parse.urlparse(path)
            qs = urllib.parse.parse_qs(parsed.query)
            ns = (qs.get("ns") or ["default"])[0]

            headers: Dict[str, str] = {}
            for line in lines[1:]:
                if ":" in line:
                    k, v = line.split(":", 1)
                    headers[k.strip().lower()] = v.strip()
            ws_key = headers.get("sec-websocket-key")
            if not ws_key:
                sock.sendall(b"HTTP/1.1 400 Bad Request\r\nConnection: close\r\n\r\n")
                return
            accept = base64.b64encode(
                hashlib.sha1((ws_key + _WS_GUID).encode("ascii")).digest()
            ).decode("ascii")
            resp = (
                "HTTP/1.1 101 Switching Protocols\r\n"
                "Upgrade: websocket\r\n"
                "Connection: Upgrade\r\n"
                f"Sec-WebSocket-Accept: {accept}\r\n\r\n"
            ).encode("ascii")
            sock.sendall(resp)

            client = _WsClient(sock, ns)
            with self._lock:
                self._clients.add(client)

            while not self._stop_event.is_set() and not client.closed:
                frame = self._read_ws_message(sock)
                if frame is None:
                    break
                opcode, payload = frame
                if opcode == 0x8:  # Close
                    client.send_frame(0x8, b"")
                    break
                if opcode == 0x9:  # Ping -> Pong
                    client.send_frame(0xA, payload)
                    continue
                if opcode == 0xA:  # Pong
                    continue
                if opcode == 0x1:  # Text JSON
                    try:
                        msg = json.loads(payload.decode("utf-8"))
                    except Exception:
                        continue
                    self._dispatch(client, msg)
        except OSError:
            pass
        finally:
            if client is not None:
                self._cleanup_client(client)
            else:
                try:
                    sock.close()
                except OSError:
                    pass

    def _collect_peer_teardown_locked(
        self, st: _NamespaceState, peer_id: str
    ) -> List[Tuple[_WsClient, Dict[str, Any]]]:
        notifications: List[Tuple[_WsClient, Dict[str, Any]]] = []
        dead_conns = [cid for cid, pair in st.conns.items() if peer_id in pair]
        for cid in dead_conns:
            a, b = st.conns.pop(cid)
            other = b if a == peer_id else a
            target = st.peers.get(other)
            if target:
                notifications.append(
                    (target, {"op": "conn-close", "connId": cid, "from": peer_id, "to": other})
                )
        dead_calls = [cid for cid, pair in st.calls.items() if peer_id in pair]
        for cid in dead_calls:
            a, b = st.calls.pop(cid)
            other = b if a == peer_id else a
            target = st.peers.get(other)
            if target:
                notifications.append(
                    (target, {"op": "call-close", "callId": cid, "from": peer_id, "to": other})
                )
        return notifications

    def _cleanup_client(self, client: _WsClient) -> None:
        notifications: List[Tuple[_WsClient, Dict[str, Any]]] = []
        with self._lock:
            self._clients.discard(client)
            st = self._namespaces.get(client.ns)
            if st:
                for pid in list(client.peer_ids):
                    if st.peers.get(pid) is client:
                        del st.peers[pid]
                    notifications.extend(self._collect_peer_teardown_locked(st, pid))
            client.peer_ids.clear()
        client.close()
        for target, payload in notifications:
            target.send_json(payload)

    def _dispatch(self, client: _WsClient, msg: Dict[str, Any]) -> None:
        op = msg.get("op")
        if not op:
            return
        ns = client.ns
        to_send: List[Tuple[_WsClient, Dict[str, Any]]] = []
        delay_ms = 0

        with self._lock:
            st = self._ns(ns)
            if op in ("data", "connect", "call", "register", "destroy"):
                if len(st.wire_log) < 5000:
                    st.wire_log.append(
                        {
                            "at": time.time(),
                            "op": op,
                            "from": msg.get("from") or msg.get("peerId"),
                            "to": msg.get("to"),
                            "payload": msg.get("payload") if op == "data" else None,
                        }
                    )

            if op == "register":
                pid = str(msg.get("peerId") or "")
                existing = st.peers.get(pid)
                if existing is not None and existing is not client and not existing.closed:
                    to_send.append(
                        (
                            client,
                            {
                                "op": "register-err",
                                "peerId": pid,
                                "type": "unavailable-id",
                                "message": f'ID "{pid}" is taken',
                            },
                        )
                    )
                else:
                    st.peers[pid] = client
                    client.peer_ids.add(pid)
                    to_send.append((client, {"op": "register-ok", "peerId": pid}))

            elif op == "connect":
                cid = msg.get("connId")
                src = msg.get("from")
                dst = msg.get("to")
                target = st.peers.get(dst)
                if not target or target.closed:
                    to_send.append(
                        (
                            client,
                            {
                                "op": "peer-unavailable",
                                "peerId": src,
                                "remoteId": dst,
                                "connId": cid,
                            },
                        )
                    )
                else:
                    st.conns[cid] = (src, dst)
                    to_send.append(
                        (
                            target,
                            {
                                "op": "incoming-conn",
                                "connId": cid,
                                "from": src,
                                "to": dst,
                                "label": msg.get("label"),
                                "metadata": msg.get("metadata"),
                            },
                        )
                    )

            elif op == "conn-ack":
                cid = msg.get("connId")
                src = msg.get("from")
                dst = msg.get("to")
                target = st.peers.get(dst)
                if target and not target.closed:
                    to_send.append(
                        (target, {"op": "conn-open", "connId": cid, "from": src, "to": dst})
                    )

            elif op == "data":
                cid = msg.get("connId")
                src = msg.get("from")
                dst = msg.get("to")
                delay_ms = st.latency_ms
                target = st.peers.get(dst)
                if target and not target.closed:
                    to_send.append(
                        (
                            target,
                            {
                                "op": "data",
                                "connId": cid,
                                "from": src,
                                "to": dst,
                                "payload": msg.get("payload"),
                            },
                        )
                    )

            elif op == "conn-close":
                cid = msg.get("connId")
                src = msg.get("from")
                dst = msg.get("to")
                st.conns.pop(cid, None)
                target = st.peers.get(dst)
                if target and not target.closed:
                    to_send.append(
                        (target, {"op": "conn-close", "connId": cid, "from": src, "to": dst})
                    )

            elif op == "call":
                cid = msg.get("callId")
                src = msg.get("from")
                dst = msg.get("to")
                target = st.peers.get(dst)
                if not target or target.closed:
                    to_send.append(
                        (
                            client,
                            {
                                "op": "peer-unavailable",
                                "peerId": src,
                                "remoteId": dst,
                                "callId": cid,
                            },
                        )
                    )
                else:
                    st.calls[cid] = (src, dst)
                    to_send.append(
                        (target, {"op": "incoming-call", "callId": cid, "from": src, "to": dst})
                    )

            elif op == "call-answer":
                cid = msg.get("callId")
                src = msg.get("from")
                dst = msg.get("to")
                target = st.peers.get(dst)
                if target and not target.closed:
                    to_send.append(
                        (target, {"op": "call-answered", "callId": cid, "from": src, "to": dst})
                    )

            elif op == "call-close":
                cid = msg.get("callId")
                src = msg.get("from")
                dst = msg.get("to")
                st.calls.pop(cid, None)
                target = st.peers.get(dst)
                if target and not target.closed:
                    to_send.append(
                        (target, {"op": "call-close", "callId": cid, "from": src, "to": dst})
                    )

            elif op == "destroy":
                pid = str(msg.get("peerId") or "")
                client.peer_ids.discard(pid)
                if st.peers.get(pid) is client:
                    del st.peers[pid]
                to_send.extend(self._collect_peer_teardown_locked(st, pid))

            elif op == "list-peers":
                to_send.append(
                    (
                        client,
                        {
                            "op": "peers-list",
                            "reqId": msg.get("reqId"),
                            "peers": sorted(st.peers.keys()),
                        },
                    )
                )

        if delay_ms > 0:
            time.sleep(delay_ms / 1000.0)
        for target, payload in to_send:
            target.send_json(payload)


# =============================================================================
# 4. PeerPage, TestSession, E2EHarness
# =============================================================================

class PeerPage:
    """Isolated Playwright BrowserContext + Page representing one user/peer."""

    def __init__(
        self,
        label: str,
        context: BrowserContext,
        page: Page,
        session: "TestSession",
    ) -> None:
        self.label = label
        self.context = context
        self.page = page
        self.session = session
        self.page_errors: List[str] = []
        self.console_errors: List[str] = []
        self.external_requests: List[str] = []
        self._closed = False

        page.on("pageerror", lambda err: self.page_errors.append(str(err)))
        page.on("console", self._on_console)

    def _on_console(self, msg: Any) -> None:
        if msg.type == "error":
            self.console_errors.append(msg.text)

    def assert_no_page_errors(self) -> None:
        if self.page_errors:
            raise AssertionError(
                f"[{self.label}] Uncaught page errors detected: {self.page_errors}"
            )

    def set_media_mode(
        self,
        mode: Optional[str] = None,
        qr_mode: Optional[str] = None,
        av_mode: Optional[str] = None,
    ) -> None:
        self.page.evaluate(
            "([m, q, a]) => window.__E2E_MEDIA__ && window.__E2E_MEDIA__.setMode(m, q, a)",
            [mode, qr_mode, av_mode],
        )

    def set_qr_payload(self, payload: Optional[str]) -> None:
        self.page.evaluate(
            "(p) => window.__E2E_MEDIA__ && window.__E2E_MEDIA__.setQrPayload(p)",
            payload,
        )

    def get_computed_style(self, selector: str, props: Sequence[str]) -> Dict[str, str]:
        return self.page.evaluate(
            """([sel, propList]) => {
                const el = document.querySelector(sel);
                if (!el) return null;
                const cs = getComputedStyle(el);
                const out = {};
                for (const p of propList) {
                    out[p] = p.startsWith('--') ? cs.getPropertyValue(p).trim() : cs[p];
                }
                return out;
            }""",
            [selector, list(props)],
        )

    def assert_no_horizontal_overflow(self, tolerance_px: int = 1, context_label: str = "") -> None:
        metrics = self.page.evaluate(
            "() => ({ scrollWidth: document.documentElement.scrollWidth, innerWidth: window.innerWidth })"
        )
        sw = metrics["scrollWidth"]
        iw = metrics["innerWidth"]
        if sw > iw + tolerance_px:
            where = f" ({context_label})" if context_label else ""
            raise AssertionError(
                f"[{self.label}]{where} Horizontal overflow detected: "
                f"scrollWidth={sw}px > innerWidth={iw}px"
            )

    def assert_not_clipped(self, selector: str) -> Dict[str, Any]:
        res = self.page.evaluate(
            """(sel) => {
                const el = document.querySelector(sel);
                if (!el) return { found: false };
                const rect = el.getBoundingClientRect();
                const vw = window.innerWidth;
                const vh = window.innerHeight;
                const issues = [];
                if (rect.width <= 0 || rect.height <= 0) {
                    issues.push(`zero size (${rect.width}x${rect.height})`);
                }
                if (rect.top < -1) issues.push(`top=${rect.top.toFixed(1)} < 0`);
                if (rect.left < -1) issues.push(`left=${rect.left.toFixed(1)} < 0`);
                if (rect.right > vw + 1) issues.push(`right=${rect.right.toFixed(1)} > vw=${vw}`);
                if (rect.bottom > vh + 1) issues.push(`bottom=${rect.bottom.toFixed(1)} > vh=${vh}`);
                let anc = el.parentElement;
                while (anc && anc !== document.body && anc !== document.documentElement) {
                    const cs = getComputedStyle(anc);
                    const oy = cs.overflowY;
                    const ox = cs.overflowX;
                    if (oy === 'hidden' || oy === 'clip' || ox === 'hidden' || ox === 'clip') {
                        const ar = anc.getBoundingClientRect();
                        if ((oy === 'hidden' || oy === 'clip') && (rect.top < ar.top - 1 || rect.bottom > ar.bottom + 1)) {
                            issues.push(
                                `vertically clipped by <${anc.tagName.toLowerCase()}#${anc.id || ''} class="${(anc.className || '').toString().slice(0, 60)}"> ` +
                                `(overflowY=${oy}, el=[${rect.top.toFixed(1)}..${rect.bottom.toFixed(1)}], anc=[${ar.top.toFixed(1)}..${ar.bottom.toFixed(1)}])`
                            );
                        }
                        if ((ox === 'hidden' || ox === 'clip') && (rect.left < ar.left - 1 || rect.right > ar.right + 1)) {
                            issues.push(
                                `horizontally clipped by <${anc.tagName.toLowerCase()}#${anc.id || ''}> ` +
                                `(overflowX=${ox}, el=[${rect.left.toFixed(1)}..${rect.right.toFixed(1)}], anc=[${ar.left.toFixed(1)}..${ar.right.toFixed(1)}])`
                            );
                        }
                    }
                    anc = anc.parentElement;
                }
                return { found: true, rect: { top: rect.top, left: rect.left, right: rect.right, bottom: rect.bottom, width: rect.width, height: rect.height }, issues };
            }""",
            selector,
        )
        if not res["found"]:
            raise AssertionError(f"[{self.label}] Element not found for clipping check: {selector}")
        if res["issues"]:
            raise AssertionError(
                f"[{self.label}] Popover/element '{selector}' is clipped: {'; '.join(res['issues'])}"
            )
        return res

    def assert_no_backdrop_blur(self, selector: str = "body *", context_label: str = "") -> None:
        hits = self.page.evaluate(
            """(sel) => {
                const out = [];
                const nodes = document.querySelectorAll(sel);
                for (const el of nodes) {
                    const cs = getComputedStyle(el);
                    if (cs.display === 'none' || cs.visibility === 'hidden') continue;
                    const rect = el.getBoundingClientRect();
                    if (rect.width === 0 && rect.height === 0) continue;
                    const bf = cs.backdropFilter || 'none';
                    const wbf = cs.webkitBackdropFilter || 'none';
                    const cls = typeof el.className === 'string' ? el.className : '';
                    const hasBlurClass = /\\bbackdrop-blur(?:-\\w+)?\\b/.test(cls);
                    if ((bf && bf !== 'none') || (wbf && wbf !== 'none') || hasBlurClass) {
                        out.push({
                            tag: el.tagName.toLowerCase(),
                            id: el.id || '',
                            cls: cls.slice(0, 80),
                            backdropFilter: bf,
                            webkitBackdropFilter: wbf,
                        });
                        if (out.length >= 10) break;
                    }
                }
                return out;
            }""",
            selector,
        )
        if hits:
            where = f" ({context_label})" if context_label else ""
            raise AssertionError(
                f"[{self.label}]{where} Neo-Brutalist zero backdrop-blur invariant violated: {hits}"
            )

    def wait_for(
        self,
        predicate_fn: Callable[[], Any],
        timeout_ms: int = 10000,
        poll_ms: int = 80,
        msg: str = "",
    ) -> Any:
        deadline = time.monotonic() + (timeout_ms / 1000.0)
        last_exc: Optional[Exception] = None
        while time.monotonic() < deadline:
            try:
                val = predicate_fn()
                if val:
                    return val
            except Exception as exc:
                last_exc = exc
            self.page.wait_for_timeout(poll_ms)
        extra = f" (last error: {last_exc})" if last_exc else ""
        raise AssertionError(msg or f"[{self.label}] Condition timed out after {timeout_ms}ms{extra}")

    def close(self) -> None:
        if self._closed:
            return
        self._closed = True
        try:
            self.context.close()
        except Exception:
            pass


class TestSession:
    """Per-test isolated namespace & PeerPage lifecycle manager."""

    def __init__(self, harness: "E2EHarness", test_id: str) -> None:
        self.harness = harness
        self.test_id = test_id
        self.ns = f"{test_id}_{uuid.uuid4().hex[:8]}"
        self.peers: List[PeerPage] = []

    @property
    def broker(self) -> PeerLoopbackBroker:
        return self.harness.broker

    def target_url(self, query: str = "", use_file_url: bool = False) -> str:
        return self.harness.get_url(query=query, use_file_url=use_file_url)

    def new_peer(
        self,
        label: str = "host",
        viewport: Any = "desktop",
        storage: Optional[Dict[str, str]] = None,
        media_mode: str = "allow",
        qr_mode: Optional[str] = None,
        av_mode: Optional[str] = None,
        qr_payload: Optional[str] = None,
        reduced_motion: str = "no-preference",
        query: str = "",
        use_file_url: bool = False,
        block_external: bool = True,
        auto_navigate: bool = True,
    ) -> PeerPage:
        if viewport == "desktop":
            vp = dict(DESKTOP_VIEWPORT)
            is_mobile = False
            has_touch = False
        elif viewport == "mobile":
            vp = dict(MOBILE_VIEWPORT)
            is_mobile = True
            has_touch = True
        elif isinstance(viewport, dict):
            vp = dict(viewport)
            is_mobile = vp.get("width", 1280) <= 500
            has_touch = is_mobile
        else:
            raise ValueError(f"Unsupported viewport: {viewport!r}")

        context = self.harness.browser.new_context(
            viewport=vp,
            is_mobile=is_mobile,
            has_touch=has_touch,
            reduced_motion=reduced_motion,
            ignore_https_errors=True,
            permissions=["clipboard-read", "clipboard-write"],
        )
        context.set_default_timeout(self.harness.default_timeout_ms)

        # 1. Inject config + PeerJS loopback & media/QR shim BEFORE any page script
        cfg = {
            "wsUrl": self.harness.broker.ws_url(self.ns),
            "ns": self.ns,
            "mediaMode": media_mode,
            "qrMode": qr_mode,
            "avMode": av_mode,
            "qrPayload": qr_payload,
        }
        context.add_init_script(f"window.__E2E_CONFIG__ = {json.dumps(cfg)};")
        context.add_init_script(script=self.harness.loopback_js_source)

        # 2. One-shot localStorage seeding (survives page.reload() without clobbering app writes)
        if storage is not None:
            seed_json = json.dumps(storage)
            context.add_init_script(
                f"""(() => {{
                    try {{
                        if (!sessionStorage.getItem('__e2e_seeded__')) {{
                            sessionStorage.setItem('__e2e_seeded__', '1');
                            const data = {seed_json};
                            for (const [k, v] of Object.entries(data)) {{
                                localStorage.setItem(k, typeof v === 'string' ? v : JSON.stringify(v));
                            }}
                        }}
                    }} catch (e) {{}}
                }})();"""
            )

        page = context.new_page()
        peer_page = PeerPage(label=label, context=context, page=page, session=self)
        self.peers.append(peer_page)

        if block_external:
            def _route_handler(route: Route) -> None:
                url = route.request.url
                if (
                    url.startswith("http://127.0.0.1")
                    or url.startswith("http://localhost")
                    or url.startswith("file://")
                    or url.startswith("data:")
                    or url.startswith("blob:")
                    or url.startswith("about:")
                ):
                    route.continue_()
                    return
                if "fonts.googleapis.com" in url or "fonts.gstatic.com" in url:
                    route.fulfill(status=200, content_type="text/css", body="")
                    return
                peer_page.external_requests.append(url)
                route.abort()

            context.route("**/*", _route_handler)

        if auto_navigate:
            url = self.target_url(query=query, use_file_url=use_file_url)
            page.goto(url, wait_until="domcontentloaded")
            page.wait_for_function(
                "() => typeof window.PLAT_show === 'function' && !!document.body.getAttribute('data-view')",
                timeout=self.harness.default_timeout_ms,
            )

        return peer_page

    def close(self) -> None:
        for pp in reversed(self.peers):
            pp.close()
        self.peers.clear()
        self.harness.broker.reset(self.ns)

    def __enter__(self) -> "TestSession":
        return self

    def __exit__(self, exc_type: Any, exc: Any, tb: Any) -> None:
        self.close()


class E2EHarness:
    """Top-level E2E harness owning shared Browser, StaticSiteServer, and PeerLoopbackBroker."""

    def __init__(
        self,
        target: Optional[str] = None,
        headed: bool = False,
        default_timeout_ms: int = 15000,
    ) -> None:
        self.target_spec = resolve_target(target)
        self.headed = headed
        self.default_timeout_ms = default_timeout_ms
        self.loopback_js_source = PEER_LOOPBACK_JS_PATH.read_text(encoding="utf-8")

        self.static_server: Optional[StaticSiteServer] = None
        self.broker = PeerLoopbackBroker()
        self._pw: Optional[Playwright] = None
        self._browser: Optional[Browser] = None
        self._active_sessions: List[TestSession] = []
        self._started = False
        self._closed = False

    @property
    def browser(self) -> Browser:
        if self._browser is None:
            raise RuntimeError("E2EHarness has not been started")
        return self._browser

    def get_url(self, query: str = "", use_file_url: bool = False) -> str:
        if use_file_url:
            if not self.target_spec.file_url:
                raise RuntimeError("file:// URL is not available for an external HTTP target")
            q = query if (not query or query.startswith("?")) else f"?{query}"
            return f"{self.target_spec.file_url}{q}"
        if self.target_spec.kind == "local":
            assert self.static_server is not None
            return self.static_server.url_for(self.target_spec.entry_rel, query=query)
        assert self.target_spec.direct_url is not None
        if not query:
            return self.target_spec.direct_url
        sep = "&" if "?" in self.target_spec.direct_url else "?"
        return f"{self.target_spec.direct_url}{sep}{query.lstrip('?')}"

    def start(self) -> "E2EHarness":
        if self._started:
            return self
        self._started = True
        atexit.register(self.stop)

        if self.target_spec.kind == "local":
            assert self.target_spec.root_dir is not None
            self.static_server = StaticSiteServer(self.target_spec.root_dir)
            self.static_server.start()

        self.broker.start()
        self._pw = sync_playwright().start()
        self._browser = self._pw.chromium.launch(
            headless=not self.headed,
            args=[
                "--no-sandbox",
                "--disable-dev-shm-usage",
                "--autoplay-policy=no-user-gesture-required",
            ],
        )
        return self

    def new_test_session(self, test_id: str) -> TestSession:
        sess = TestSession(self, test_id)
        self._active_sessions.append(sess)
        return sess

    def stop(self) -> None:
        if self._closed:
            return
        self._closed = True
        for sess in list(self._active_sessions):
            try:
                sess.close()
            except Exception:
                pass
        self._active_sessions.clear()

        if self._browser is not None:
            try:
                self._browser.close()
            except Exception:
                pass
            self._browser = None

        if self._pw is not None:
            try:
                self._pw.stop()
            except Exception:
                pass
            self._pw = None

        if self.static_server is not None:
            self.static_server.stop()
            self.static_server = None

        self.broker.stop()

    def __enter__(self) -> "E2EHarness":
        return self.start()

    def __exit__(self, exc_type: Any, exc: Any, tb: Any) -> None:
        self.stop()


def install_signal_handlers(harness: E2EHarness) -> None:
    """Ensure SIGINT/SIGTERM perform clean zero-zombie teardown."""
    def _handle(signum: int, _frame: Any) -> None:
        harness.stop()
        raise SystemExit(128 + signum)

    for sig in (signal.SIGINT, signal.SIGTERM):
        try:
            signal.signal(sig, _handle)
        except Exception:
            pass
