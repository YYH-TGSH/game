/* eslint-disable */
/**
 * Opaque-box browser-side PeerJS loopback & deterministic media/QR shim.
 * Injected via Playwright `context.add_init_script` BEFORE any page <script>.
 * Never modifies index.html or app code; traps vendored PeerJS while allowing
 * shell.js's `window.Peer = PlatPeer` multiplexer override cleanly.
 */
(function () {
  'use strict';
  if (window.__E2E_LOOPBACK_INSTALLED__) return;
  window.__E2E_LOOPBACK_INSTALLED__ = true;

  var cfg = window.__E2E_CONFIG__ || {};
  var WS_URL = cfg.wsUrl || '';

  // =========================================================================
  // 1. Minimal EventEmitter
  // =========================================================================
  function Emitter() {
    this._ev = Object.create(null);
  }
  Emitter.prototype.on = function (name, fn) {
    if (typeof fn !== 'function') return this;
    (this._ev[name] = this._ev[name] || []).push(fn);
    return this;
  };
  Emitter.prototype.once = function (name, fn) {
    if (typeof fn !== 'function') return this;
    var self = this;
    function wrap() {
      self.off(name, wrap);
      fn.apply(self, arguments);
    }
    wrap._orig = fn;
    return this.on(name, wrap);
  };
  Emitter.prototype.off = function (name, fn) {
    var list = this._ev[name];
    if (!list) return this;
    if (!fn) {
      delete this._ev[name];
      return this;
    }
    this._ev[name] = list.filter(function (f) { return f !== fn && f._orig !== fn; });
    return this;
  };
  Emitter.prototype.removeListener = Emitter.prototype.off;
  Emitter.prototype.removeAllListeners = function (name) {
    if (name) delete this._ev[name];
    else this._ev = Object.create(null);
    return this;
  };
  Emitter.prototype.emit = function (name) {
    var list = this._ev[name];
    if (!list || !list.length) return false;
    var args = Array.prototype.slice.call(arguments, 1);
    var copy = list.slice();
    for (var i = 0; i < copy.length; i++) {
      try {
        copy[i].apply(this, args);
      } catch (err) {
        setTimeout(function (e) { throw e; }, 0, err);
      }
    }
    return true;
  };

  function makePeerError(type, message) {
    var err = new Error(message || type);
    err.type = type;
    return err;
  }

  // =========================================================================
  // 2. Real Chromium MediaStream Synthesizer + Deterministic Media / QR Stub
  // =========================================================================
  var _sharedAc = null;
  var _mediaState = {
    mode: cfg.mediaMode || 'allow',
    qrMode: cfg.qrMode || null,
    avMode: cfg.avMode || null,
    qrPayload: cfg.qrPayload !== undefined ? cfg.qrPayload : null,
    getUserMediaCalls: []
  };

  function getAudioContext() {
    if (_sharedAc) return _sharedAc;
    var AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    try {
      _sharedAc = new AC();
    } catch (e) {
      return null;
    }
    return _sharedAc;
  }

  function createFakeMediaStream(constraints) {
    constraints = constraints || { video: true, audio: true };
    var wantVideo = constraints.video !== false && constraints.video !== undefined ? true : (constraints.video !== false);
    var wantAudio = !!constraints.audio;
    var tracks = [];

    if (wantVideo) {
      var canvas = document.createElement('canvas');
      canvas.width = 64;
      canvas.height = 64;
      var ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.fillStyle = '#4ADE80';
        ctx.fillRect(0, 0, 64, 64);
        ctx.fillStyle = '#1E293B';
        ctx.fillRect(16, 16, 32, 32);
      }
      if (typeof canvas.captureStream === 'function') {
        var vs = canvas.captureStream(5);
        var vt = vs.getVideoTracks()[0];
        if (vt) tracks.push(vt);
      }
    }

    if (wantAudio) {
      var ac = getAudioContext();
      if (ac && typeof ac.createMediaStreamDestination === 'function') {
        var dest = ac.createMediaStreamDestination();
        var at = dest.stream.getAudioTracks()[0];
        if (at) tracks.push(at);
      }
    }

    return new MediaStream(tracks);
  }

  function effectiveMediaMode(constraints) {
    var isAv = !!(constraints && constraints.audio);
    if (isAv && _mediaState.avMode) return _mediaState.avMode;
    if (!isAv && _mediaState.qrMode) return _mediaState.qrMode;
    return _mediaState.mode || 'allow';
  }

  function fakeGetUserMedia(constraints) {
    _mediaState.getUserMediaCalls.push({
      at: Date.now(),
      constraints: constraints || null
    });
    var mode = effectiveMediaMode(constraints);
    if (mode === 'deny') {
      return Promise.reject(new DOMException('Permission denied', 'NotAllowedError'));
    }
    if (mode === 'not_found') {
      return Promise.reject(new DOMException('Requested device not found', 'NotFoundError'));
    }
    if (mode === 'fail') {
      return Promise.reject(new DOMException('Camera failed', 'AbortError'));
    }
    try {
      return Promise.resolve(createFakeMediaStream(constraints));
    } catch (e) {
      return Promise.reject(e);
    }
  }

  function applyMediaDevicesShim() {
    var mediaDevicesProxy = {
      get getUserMedia() {
        var overall = _mediaState.mode;
        if (overall === 'unsupported' && !_mediaState.qrMode && !_mediaState.avMode) {
          return undefined;
        }
        return fakeGetUserMedia;
      },
      enumerateDevices: function () {
        return Promise.resolve([]);
      }
    };
    try {
      Object.defineProperty(navigator, 'mediaDevices', {
        configurable: true,
        enumerable: true,
        get: function () {
          if (_mediaState.mode === 'unsupported' && !_mediaState.qrMode && !_mediaState.avMode) {
            return undefined;
          }
          return mediaDevicesProxy;
        }
      });
    } catch (e) {
      // Fallback if navigator.mediaDevices is non-configurable
      if (navigator.mediaDevices) {
        try {
          navigator.mediaDevices.getUserMedia = fakeGetUserMedia;
        } catch (_) {}
      }
    }
  }

  var _origBarcodeDetector = window.BarcodeDetector;
  function applyBarcodeDetectorShim() {
    if (_mediaState.qrPayload !== null && _mediaState.qrPayload !== undefined) {
      window.BarcodeDetector = function FakeBarcodeDetector() {};
      window.BarcodeDetector.getSupportedFormats = function () {
        return Promise.resolve(['qr_code']);
      };
      window.BarcodeDetector.prototype.detect = function () {
        var val = _mediaState.qrPayload;
        if (!val) return Promise.resolve([]);
        return Promise.resolve([{ rawValue: String(val) }]);
      };
    } else if (_origBarcodeDetector !== undefined) {
      window.BarcodeDetector = _origBarcodeDetector;
    } else {
      try { delete window.BarcodeDetector; } catch (_) { window.BarcodeDetector = undefined; }
    }
  }

  applyMediaDevicesShim();
  applyBarcodeDetectorShim();

  window.__E2E_MEDIA__ = {
    setMode: function (mode, qrMode, avMode) {
      if (mode !== undefined && mode !== null) _mediaState.mode = mode;
      if (qrMode !== undefined) _mediaState.qrMode = qrMode;
      if (avMode !== undefined) _mediaState.avMode = avMode;
    },
    setQrPayload: function (payload) {
      _mediaState.qrPayload = payload;
      applyBarcodeDetectorShim();
    },
    getState: function () {
      return {
        mode: _mediaState.mode,
        qrMode: _mediaState.qrMode,
        avMode: _mediaState.avMode,
        qrPayload: _mediaState.qrPayload,
        calls: _mediaState.getUserMediaCalls.length
      };
    },
    createFakeStream: createFakeMediaStream
  };

  // =========================================================================
  // 3. WebSocket Relay Client (shared per document, multiplexed by peerId)
  // =========================================================================
  var _ws = null;
  var _wsReady = false;
  var _outQueue = [];
  var _peersById = Object.create(null);
  var _pendingListReqs = Object.create(null);
  var _seq = 1;

  function nextId(prefix) {
    return (prefix || 'id') + '-' + (_seq++) + '-' + Math.random().toString(36).slice(2, 8);
  }

  function ensureWs() {
    if (!WS_URL) return;
    if (_ws && (_ws.readyState === WebSocket.OPEN || _ws.readyState === WebSocket.CONNECTING)) {
      return;
    }
    _wsReady = false;
    try {
      _ws = new WebSocket(WS_URL);
    } catch (e) {
      return;
    }
    _ws.onopen = function () {
      _wsReady = true;
      var q = _outQueue.slice();
      _outQueue.length = 0;
      for (var i = 0; i < q.length; i++) {
        try { _ws.send(q[i]); } catch (_) {}
      }
    };
    _ws.onmessage = function (ev) {
      var msg;
      try { msg = JSON.parse(ev.data); } catch (_) { return; }
      handleBrokerMessage(msg);
    };
    _ws.onclose = function () {
      _wsReady = false;
    };
    _ws.onerror = function () {};
  }

  function wsSend(obj) {
    var raw = JSON.stringify(obj);
    ensureWs();
    if (_ws && _wsReady && _ws.readyState === WebSocket.OPEN) {
      try { _ws.send(raw); } catch (_) {}
    } else {
      _outQueue.push(raw);
    }
  }

  function handleBrokerMessage(msg) {
    if (!msg || !msg.op) return;
    var op = msg.op;

    if (op === 'register-ok') {
      var pOk = _peersById[msg.peerId];
      if (pOk && !pOk.destroyed) {
        pOk.open = true;
        pOk.disconnected = false;
        pOk.emit('open', pOk.id);
      }
      return;
    }

    if (op === 'register-err') {
      var pErr = _peersById[msg.peerId];
      if (pErr && !pErr.destroyed) {
        delete _peersById[msg.peerId];
        pErr.emit('error', makePeerError(msg.type || 'unavailable-id', msg.message || 'ID taken'));
      }
      return;
    }

    if (op === 'peer-unavailable') {
      var pUn = _peersById[msg.peerId];
      if (pUn && !pUn.destroyed) {
        var err = makePeerError('peer-unavailable', 'Could not connect to peer ' + msg.remoteId);
        if (msg.connId && pUn._conns[msg.connId]) {
          var badConn = pUn._conns[msg.connId];
          delete pUn._conns[msg.connId];
          badConn.open = false;
          badConn.emit('error', err);
          badConn.emit('close');
        }
        if (msg.callId && pUn._calls[msg.callId]) {
          var badCall = pUn._calls[msg.callId];
          delete pUn._calls[msg.callId];
          badCall.open = false;
          badCall.emit('error', err);
          badCall.emit('close');
        }
        pUn.emit('error', err);
      }
      return;
    }

    if (op === 'incoming-conn') {
      var pIn = _peersById[msg.to];
      if (!pIn || pIn.destroyed) {
        wsSend({ op: 'conn-close', connId: msg.connId, from: msg.to, to: msg.from });
        return;
      }
      var rc = new LoopbackDataConn(pIn, msg.from, msg.connId, {
        label: msg.label,
        metadata: msg.metadata
      });
      rc.open = true;
      pIn._conns[msg.connId] = rc;
      pIn._addConnectionEntry(msg.from, rc);
      pIn.emit('connection', rc);
      rc.emit('open');
      wsSend({ op: 'conn-ack', connId: msg.connId, from: msg.to, to: msg.from });
      return;
    }

    if (op === 'conn-open') {
      var pCo = _peersById[msg.to];
      if (!pCo || pCo.destroyed) return;
      var oc = pCo._conns[msg.connId];
      if (oc && !oc._closed) {
        oc.open = true;
        oc.emit('open');
      }
      return;
    }

    if (op === 'data') {
      var pD = _peersById[msg.to];
      if (!pD || pD.destroyed) return;
      var dc = pD._conns[msg.connId];
      if (dc && !dc._closed) {
        dc._deliverData(msg.payload);
      }
      return;
    }

    if (op === 'conn-close') {
      var pCl = _peersById[msg.to];
      if (!pCl) return;
      var cc = pCl._conns[msg.connId];
      if (cc) {
        cc._localClose(false);
      }
      return;
    }

    if (op === 'incoming-call') {
      var pMc = _peersById[msg.to];
      if (!pMc || pMc.destroyed) {
        wsSend({ op: 'call-close', callId: msg.callId, from: msg.to, to: msg.from });
        return;
      }
      var incCall = new LoopbackMediaConn(pMc, msg.from, msg.callId, true);
      pMc._calls[msg.callId] = incCall;
      pMc.emit('call', incCall);
      return;
    }

    if (op === 'call-answered') {
      var pCa = _peersById[msg.to];
      if (!pCa || pCa.destroyed) return;
      var outCall = pCa._calls[msg.callId];
      if (outCall && !outCall._closed) {
        outCall.open = true;
        setTimeout(function () {
          if (!outCall._closed) {
            outCall.emit('stream', createFakeMediaStream({ video: true, audio: true }));
          }
        }, 0);
      }
      return;
    }

    if (op === 'call-close') {
      var pCc = _peersById[msg.to];
      if (!pCc) return;
      var mc = pCc._calls[msg.callId];
      if (mc) {
        mc._localClose(false);
      }
      return;
    }

    if (op === 'peers-list') {
      var cb = _pendingListReqs[msg.reqId];
      if (cb) {
        delete _pendingListReqs[msg.reqId];
        try { cb(msg.peers || []); } catch (_) {}
      }
    }
  }

  // =========================================================================
  // 4. LoopbackDataConn / LoopbackMediaConn / LoopbackPeer
  // =========================================================================
  function LoopbackDataConn(ownerPeer, remoteId, connId, opts) {
    Emitter.call(this);
    opts = opts || {};
    this._owner = ownerPeer;
    this.peer = remoteId;
    this.connectionId = connId;
    this.label = opts.label || connId;
    this.metadata = opts.metadata;
    this.open = false;
    this._closed = false;
    this._dq = [];
  }
  LoopbackDataConn.prototype = Object.create(Emitter.prototype);
  LoopbackDataConn.prototype.constructor = LoopbackDataConn;

  LoopbackDataConn.prototype.on = function (name, fn) {
    Emitter.prototype.on.call(this, name, fn);
    var self = this;
    if (name === 'open' && this.open && !this._closed) {
      setTimeout(function () {
        if (self.open && !self._closed) fn.call(self);
      }, 0);
    } else if (name === 'data' && this._dq.length) {
      var pending = this._dq.splice(0, this._dq.length);
      setTimeout(function () {
        for (var i = 0; i < pending.length; i++) {
          if (!self._closed) self.emit('data', pending[i]);
        }
      }, 0);
    }
    return this;
  };

  LoopbackDataConn.prototype._deliverData = function (payload) {
    if (this._closed) return;
    if (!this._ev.data || !this._ev.data.length) {
      this._dq.push(payload);
      return;
    }
    this.emit('data', payload);
  };

  LoopbackDataConn.prototype.send = function (data) {
    if (this._closed || !this._owner || this._owner.destroyed) return;
    var cloned;
    try {
      cloned = JSON.parse(JSON.stringify(data));
    } catch (_) {
      cloned = data;
    }
    wsSend({
      op: 'data',
      connId: this.connectionId,
      from: this._owner.id,
      to: this.peer,
      payload: cloned
    });
  };

  LoopbackDataConn.prototype._localClose = function (notifyRemote) {
    if (this._closed) return;
    this._closed = true;
    this.open = false;
    if (this._owner) {
      delete this._owner._conns[this.connectionId];
      this._owner._removeConnectionEntry(this.peer, this);
    }
    if (notifyRemote && this._owner) {
      wsSend({
        op: 'conn-close',
        connId: this.connectionId,
        from: this._owner.id,
        to: this.peer
      });
    }
    this.emit('close');
  };

  LoopbackDataConn.prototype.close = function () {
    this._localClose(true);
  };

  function LoopbackMediaConn(ownerPeer, remoteId, callId, isIncoming) {
    Emitter.call(this);
    this._owner = ownerPeer;
    this.peer = remoteId;
    this.connectionId = callId;
    this.open = false;
    this._closed = false;
    this._isIncoming = !!isIncoming;
  }
  LoopbackMediaConn.prototype = Object.create(Emitter.prototype);
  LoopbackMediaConn.prototype.constructor = LoopbackMediaConn;

  LoopbackMediaConn.prototype.answer = function (stream) {
    if (this._closed) return;
    this.open = true;
    this.localStream = stream || null;
    wsSend({
      op: 'call-answer',
      callId: this.connectionId,
      from: this._owner.id,
      to: this.peer
    });
    var self = this;
    setTimeout(function () {
      if (!self._closed) {
        self.emit('stream', createFakeMediaStream({ video: true, audio: true }));
      }
    }, 0);
  };

  LoopbackMediaConn.prototype._localClose = function (notifyRemote) {
    if (this._closed) return;
    this._closed = true;
    this.open = false;
    if (this._owner) {
      delete this._owner._calls[this.connectionId];
    }
    if (notifyRemote && this._owner) {
      wsSend({
        op: 'call-close',
        callId: this.connectionId,
        from: this._owner.id,
        to: this.peer
      });
    }
    this.emit('close');
  };

  LoopbackMediaConn.prototype.close = function () {
    this._localClose(true);
  };

  function LoopbackPeer(id, opts) {
    if (!(this instanceof LoopbackPeer)) return new LoopbackPeer(id, opts);
    Emitter.call(this);
    if (id && typeof id === 'object') {
      opts = id;
      id = null;
    }
    this.id = (typeof id === 'string' && id.trim()) ? id.trim() : nextId('lb');
    this.options = opts || {};
    this.open = false;
    this.destroyed = false;
    this.disconnected = false;
    this.connections = Object.create(null);
    this._conns = Object.create(null);
    this._calls = Object.create(null);

    _peersById[this.id] = this;
    wsSend({ op: 'register', peerId: this.id });
  }
  LoopbackPeer.prototype = Object.create(Emitter.prototype);
  LoopbackPeer.prototype.constructor = LoopbackPeer;
  LoopbackPeer.__isLoopback = true;

  LoopbackPeer.prototype.on = function (name, fn) {
    Emitter.prototype.on.call(this, name, fn);
    var self = this;
    if (name === 'open' && this.open && !this.destroyed) {
      setTimeout(function () {
        if (self.open && !self.destroyed) fn.call(self, self.id);
      }, 0);
    }
    return this;
  };

  LoopbackPeer.prototype._addConnectionEntry = function (remoteId, conn) {
    (this.connections[remoteId] = this.connections[remoteId] || []).push(conn);
  };

  LoopbackPeer.prototype._removeConnectionEntry = function (remoteId, conn) {
    var arr = this.connections[remoteId];
    if (!arr) return;
    this.connections[remoteId] = arr.filter(function (c) { return c !== conn; });
    if (!this.connections[remoteId].length) delete this.connections[remoteId];
  };

  LoopbackPeer.prototype.connect = function (remoteId, opts) {
    var connId = nextId('dc');
    var conn = new LoopbackDataConn(this, remoteId, connId, opts);
    if (this.destroyed) return conn;
    this._conns[connId] = conn;
    this._addConnectionEntry(remoteId, conn);
    wsSend({
      op: 'connect',
      connId: connId,
      from: this.id,
      to: remoteId,
      label: conn.label,
      metadata: conn.metadata
    });
    return conn;
  };

  LoopbackPeer.prototype.call = function (remoteId, stream, opts) {
    var callId = nextId('mc');
    var call = new LoopbackMediaConn(this, remoteId, callId, false);
    call.localStream = stream || null;
    if (this.destroyed) return call;
    this._calls[callId] = call;
    wsSend({
      op: 'call',
      callId: callId,
      from: this.id,
      to: remoteId
    });
    return call;
  };

  LoopbackPeer.prototype.disconnect = function () {
    if (this.disconnected || this.destroyed) return;
    this.disconnected = true;
    this.open = false;
    this.emit('disconnected', this.id);
  };

  LoopbackPeer.prototype.reconnect = function () {
    if (this.destroyed) return;
    this.disconnected = false;
    wsSend({ op: 'register', peerId: this.id });
  };

  LoopbackPeer.prototype.destroy = function () {
    if (this.destroyed) return;
    this.destroyed = true;
    this.disconnected = true;
    this.open = false;
    var cid;
    for (cid in this._conns) {
      if (Object.prototype.hasOwnProperty.call(this._conns, cid)) {
        this._conns[cid]._localClose(true);
      }
    }
    for (cid in this._calls) {
      if (Object.prototype.hasOwnProperty.call(this._calls, cid)) {
        this._calls[cid]._localClose(true);
      }
    }
    if (_peersById[this.id] === this) {
      delete _peersById[this.id];
    }
    wsSend({ op: 'destroy', peerId: this.id });
    this.emit('close');
  };

  LoopbackPeer.prototype.listAllPeers = function (cb) {
    if (typeof cb !== 'function') return;
    var reqId = nextId('list');
    _pendingListReqs[reqId] = cb;
    wsSend({ op: 'list-peers', reqId: reqId });
  };

  // =========================================================================
  // 5. Configurable window.Peer & window.peerjs Trap
  //    Silently ignores vendored PeerJS (`DEFAULT_KEY === 'peerjs'`) while
  //    allowing shell.js `window.Peer = PlatPeer` through cleanly.
  // =========================================================================
  var _currentPeer = LoopbackPeer;
  var _peerjsObj = { Peer: LoopbackPeer };

  function isVendorPeer(val) {
    if (!val || val === LoopbackPeer) return false;
    if (val.DEFAULT_KEY === 'peerjs') return true;
    if (_peerjsObj && _peerjsObj.__origPeer === val) return true;
    try {
      var cs = document.currentScript;
      if (cs && (cs.getAttribute('data-vendor') === 'peerjs' || /peerjs/i.test(cs.src || ''))) {
        return true;
      }
    } catch (_) {}
    return false;
  }

  Object.defineProperty(window, 'peerjs', {
    configurable: true,
    enumerable: true,
    get: function () { return _peerjsObj; },
    set: function (v) {
      if (v && typeof v === 'object') {
        _peerjsObj = Object.assign({}, v, { Peer: LoopbackPeer, __origPeer: v.Peer });
      }
    }
  });

  Object.defineProperty(window, 'Peer', {
    configurable: true,
    enumerable: true,
    get: function () { return _currentPeer; },
    set: function (val) {
      if (isVendorPeer(val)) return;
      _currentPeer = val;
    }
  });

  window.__E2E_LOOPBACK__ = {
    LoopbackPeer: LoopbackPeer,
    wsUrl: WS_URL,
    getPeers: function () { return Object.keys(_peersById); }
  };
})();
