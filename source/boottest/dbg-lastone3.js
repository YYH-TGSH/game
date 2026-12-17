// v1.27.0 最後一位規則＋數獨經濟改版（使用者 2026-11-01 定案）：
// 最後一位：只剩一位未完賽時，庫存攻擊道具全轉禮物、飛來的也轉、房主里程碑對他只發禮物（兩款）。
// 數獨經濟：禮物改計量制（每完成行/列/宮/數字 +0.5，滿 1 才送；36 次＝18 個）、里程碑改每 5% 逐格補報不跳過。
// 驗法：雙頁開局、mock 連線注入真路徑訊息、真解題跨里程碑/完成行，斷言 DOM。
const { JSDOM, VirtualConsole } = require('jsdom');
const fs = require('fs');
const file = process.env.BUNDLE || '/home/hatch/workspace/game/platform/platform-v1-test.html';
let html = fs.readFileSync(file, 'utf8');
const mock = require('./mockpeer.js');
const marker = '<script src="https://unpkg.com/peerjs@1.5.2/dist/peerjs.min.js"></script>';
html = html.replace(marker, () => '<script>' + mock + '</scr' + 'ipt>');
let pass = 0, fail = 0;
const check = (n, c, x) => { if (c) { pass++; console.log('✅ ' + n + (x ? ' — ' + x : '')); } else { fail++; console.log('❌ ' + n + (x ? ' — ' + x : '')); } };
const sleep = (ms) => new Promise(r => setTimeout(r, ms));
async function waitFor(fn, ms, label) { const t0 = Date.now(); while (Date.now() - t0 < ms) { try { const v = fn(); if (v) return v; } catch (e) {} await sleep(300); } console.log('  (timeout: ' + label + ')'); return null; }
function loadPage(reg, label) {
  const errs = [];
  const vc = new VirtualConsole();
  vc.on('jsdomError', e => { const m = String((e.detail && e.detail.message) || e.message || e); if (!/scrollTo|getContext|Not implemented|Could not parse CSS|Could not load/i.test(m)) errs.push(m); });
  vc.on('error', m => errs.push(String(m)));
  const dom = new JSDOM(html, { url: 'https://localhost/', resources: 'usable', runScripts: 'dangerously', pretendToBeVisual: true, virtualConsole: vc,
    beforeParse(w) { w.__SHARED_REG__ = reg; w.scrollTo = () => {}; try { w.localStorage.setItem('sudoku_input_mode', 'cell'); } catch (e) {} w.addEventListener('error', e => { if (e.message && !/Script error/.test(e.message)) errs.push(e.message); }); } });
  return { window: dom.window, document: dom.window.document, errors: errs, label };
}
const clickEl = (p, el) => { if (el) el.dispatchEvent(new p.window.MouseEvent('click', { bubbles: true })); return !!el; };
async function openRoom(H, G, game, mode) {
  const click = (p, sel) => clickEl(p, p.document.querySelector(sel));
  const hubRoom = (p) => { const rm = p.document.querySelector('#lob-step-room'); return rm && rm.style.display === 'block' ? rm : null; };
  for (const p of [H, G]) { const ok = await waitFor(() => (typeof p.window.PLAT_show === 'function' && p.window.__PLAT_NET) ? true : null, 120000, p.label + ' shell'); if (!ok) throw new Error('SHELL NOT READY ' + p.label); }
  click(H, '#lob-go-create'); await waitFor(() => H.document.querySelector('#lob-step-nick').style.display !== 'none', 30000, 'H nick');
  H.document.querySelector('#lob-name').value = '房主甲'; click(H, '#lob-confirm');
  await waitFor(() => hubRoom(H), 60000, 'H room');
  const code = H.window.__PLAT_NET.code;
  click(G, '#lob-go-join'); await waitFor(() => G.document.querySelector('#lob-step-nick').style.display !== 'none', 30000, 'G nick');
  G.document.querySelector('#lob-name').value = '來賓乙'; G.document.querySelector('#lob-code').value = code; click(G, '#lob-confirm');
  await waitFor(() => hubRoom(G), 60000, 'G room');
  await waitFor(() => H.window.__PLAT_NET.roster.length === 2 ? true : null, 30000, 'roster 2');
  clickEl(H, H.document.querySelector('#lob-step-room [data-rtab="' + game + '"]'));
  await sleep(600);
  clickEl(H, H.document.querySelector('#lob-step-room [data-hub-mode="' + mode + '"]'));
  await sleep(800);
  const readyBtn = (p) => p.document.querySelector('#lob-step-room [data-pr="ready"]');
  const startBtn = (p) => p.document.querySelector('#lob-step-room [data-pr="start"]');
  await waitFor(() => readyBtn(G) && readyBtn(H), 20000, 'ready btns');
  clickEl(G, readyBtn(G)); clickEl(H, readyBtn(H));
  const unlocked = await waitFor(() => { const b = startBtn(H); return (b && !b.disabled) ? b : null; }, 30000, 'start unlocked');
  clickEl(H, unlocked);
}
function makeInject(page, fromPid, game) {
  return (pd) => {
    const conn = page.window.__PLAT_NET.conns[fromPid];
    if (!conn || !conn._h || !conn._h.data) return false;
    const copy = JSON.parse(JSON.stringify({ __pg: game, __pd: pd }));
    conn._h.data.slice().forEach(f => { try { f(copy); } catch (e) {} });
    return true;
  };
}
const dockBtn = (p, view, icon) => { const bs = [...p.document.querySelectorAll(view + ' button')]; return bs.find(b => (b.textContent || '').includes(icon) && b.className.includes('rounded-full')) || null; };
const badge = (btn) => { if (!btn) return null; const s = [...btn.querySelectorAll('span')].map(x => x.textContent.trim()).find(t => /^[0-9]+$/.test(t)); return s ? parseInt(s, 10) : 1; };
// ---------- 數獨解題（讀 DOM 題面→回溯解→格子先行填指定格） ----------
function readBoard(D) {
  const cells = {};
  D.querySelectorAll('#view-sudoku g[id^="cell-"]').forEach(g => { const id = g.getAttribute('id').slice(5); const t = (g.textContent || '').trim(); cells[id] = t ? parseInt(t, 10) : 0; });
  return cells;
}
function solveN(board) {
  const ids = Object.keys(board);
  const N = Math.round(Math.sqrt(ids.length));
  const B = N === 4 ? 2 : 3;
  const grid = {}; ids.forEach(id => { grid[id] = board[id]; });
  const ok = (id, v) => { const [x, y] = id.split('-').map(Number); for (const o of ids) { if (o === id) continue; const [ox, oy] = o.split('-').map(Number); if (grid[o] === v && (ox === x || oy === y || (Math.floor(ox / B) === Math.floor(x / B) && Math.floor(oy / B) === Math.floor(y / B)))) return false; } return true; };
  const empties = ids.filter(id => !grid[id]);
  const bt = (i) => { if (i === empties.length) return true; const id = empties[i]; for (let v = 1; v <= N; v++) { if (ok(id, v)) { grid[id] = v; if (bt(i + 1)) return true; grid[id] = 0; } } return false; };
  bt(0); return grid;
}
async function fillIds(p, ids, sol) {
  for (const id of ids) {
    const g = p.document.querySelector('#view-sudoku g[id="cell-' + id + '"]');
    if (!g) continue;
    clickEl(p, g); await sleep(120);
    const btn = [...p.document.querySelectorAll('#view-sudoku button')].find(b => (b.textContent || '').trim() === String(sol[id]));
    if (btn) clickEl(p, btn);
    await sleep(120);
  }
}

(async () => {
  // ================= 數獨 A：最後一位轉換 =================
  {
    const reg = {};
    const H = loadPage(reg, 'H2'), G = loadPage(reg, 'G2');
    await openRoom(H, G, 'sudoku', 'brawl');
    const inGame = await waitFor(() => { const v = G.document.querySelector('#view-sudoku'); return (v && v.classList.contains('active')) ? true : null; }, 90000, 'G in sudoku');
    check('數獨：來賓進入競賽', !!inGame);
    await waitFor(() => G.document.querySelectorAll('#view-sudoku g[id^="cell-"]').length > 0 ? true : null, 90000, 'G cells');
    await sleep(8000);
    const hostPid = H.window.__PLAT_NET.myPid, guestPid = G.window.__PLAT_NET.myPid;
    const gUid = G.window.localStorage.getItem('plat_uid_sudoku'), hUid = H.window.localStorage.getItem('plat_uid_sudoku');
    const injectG = makeInject(G, hostPid, 'sudoku');
    const injectH = makeInject(H, guestPid, 'sudoku');
    const weaponBtn = (icon) => { const bs = [...G.document.querySelectorAll('#view-sudoku button')]; return bs.find(b => (b.textContent || '').includes(icon)) || null; };
    injectG({ type: 'RECEIVE_WEAPON', targetUid: gUid, weaponType: 'balloon', id: 'lb1', timestamp: Date.now() });
    injectG({ type: 'RECEIVE_WEAPON', targetUid: gUid, weaponType: 'eraser', id: 'le1', timestamp: Date.now() });
    const stocked = await waitFor(() => (weaponBtn('💧') && weaponBtn('🧹')) ? true : null, 30000, 'G weapons stocked');
    check('數獨：來賓持有水球＋橡皮擦', !!stocked);
    const injRet = injectH({ type: 'GHOST_I_WON', senderUid: gUid, id: 'w1', time: Date.now(), winInfo: { id: hUid, name: '房主甲', color: '#e74c3c', time: '01:00' } });
    console.log('DBG3 injectH ret=', injRet, 'H conns=', Object.keys(H.window.__PLAT_NET.conns || {}), 'guestPid=', guestPid);
    await sleep(4000);
    const chips = (p) => [...p.document.querySelectorAll('#view-sudoku [data-fly-uid]')].map(e => (e.textContent || '').replace(/\s+/g, ' ').trim()).join(' || ');
    console.log('DBG3 H chips:', chips(H));
    console.log('DBG3 G chips:', chips(G));
    const converted = await waitFor(() => (!weaponBtn('💧') && !weaponBtn('🧹') && G.document.querySelector('#btn-open-gift')) ? true : null, 30000, 'G converted');
    check('數獨：剩最後一位 → 武器全轉禮物（武器鈕消失、禮物鈕出現）', !!converted);
    const filledCount = () => [...G.document.querySelectorAll('#view-sudoku g[id^="cell-"] text')].filter(t => /^[1-9]$/.test((t.textContent || '').trim())).length;
    const filledBefore = filledCount();
    injectG({ type: 'RECEIVE_GIFT', targetUid: gUid, senderUid: hUid, id: 'lg1', timestamp: Date.now() });
    const opened = await waitFor(() => (!G.document.querySelector('#btn-open-gift') && filledCount() >= filledBefore + 2) ? true : null, 30000, 'G gifts auto-open');
    check('數獨：轉換的禮物是真禮物（湊滿 3 自動拆開並揭露格子）', !!opened, 'filled ' + filledBefore + '->' + filledCount());
    injectG({ type: 'RECEIVE_WEAPON', targetUid: gUid, weaponType: 'balloon', id: 'lb2', timestamp: Date.now() });
    const inflight = await waitFor(() => (!weaponBtn('💧') && G.document.querySelector('#btn-open-gift')) ? true : null, 20000, 'G inflight weapon converts');
    check('數獨：最後一位收到武器直接轉禮物', !!inflight);
    check('數獨 A：雙邊零錯誤', H.errors.length === 0 && G.errors.length === 0, (H.errors[0] || '') + ' | ' + (G.errors[0] || ''));
    H.window.close(); G.window.close();
  }
  console.log('=== dbg3 done: ' + pass + ' pass, ' + fail + ' fail ===');
})().catch(e => { console.error('FATAL', e); process.exit(2); });
