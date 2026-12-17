// v1.5.0 驗證：(A) 數獨來賓重入後不得出現開始鈕（isHost 未重置 bug）；(B) 開始按鈕門檻：全員準備或等待滿 PLAT_START_WAIT_MS 才亮
const fs = require('fs');
const { JSDOM, VirtualConsole } = require('jsdom');
const mockSrc = require('./mockpeer.js');
const { sleep, waitFor, click, check, report } = require('./harness');
const SHARED_REG = {};
function loadPageShared(htmlPath) {
  let html = fs.readFileSync(htmlPath, 'utf8');
  html = html.replace(/<script[^>]+src="[^"]*peerjs[^"]*"[^>]*><\/script>/, '<script>' + mockSrc + '</script>');
  const errors = [];
  const vc = new VirtualConsole();
  vc.on('jsdomError', (e) => { const m = String((e.detail && e.detail.message) || e.message || e); if (!/scrollTo|getContext|Not implemented|Could not parse CSS|Could not load/i.test(m)) errors.push(m); });
  vc.on('error', (m) => errors.push(String(m)));
  const dom = new JSDOM(html, {
    url: 'https://localhost/', resources: 'usable', runScripts: 'dangerously', pretendToBeVisual: true, virtualConsole: vc,
    beforeParse(window) {
      window.__SHARED_REG__ = SHARED_REG;
      window.fetch = (url, opts) => fetch(new URL(url, window.location.href).href, opts);
      window.scrollTo = () => {};
    },
  });
  const w = dom.window;
  w.addEventListener('error', (e) => { if (e.message && !/Script error/.test(e.message)) errors.push(e.message); });
  return { w, D: w.document, errors };
}
function setInput(w, el, val) {
  if (!el) return false;
  const setter = Object.getOwnPropertyDescriptor(w.HTMLInputElement.prototype, 'value').set;
  setter.call(el, val);
  el.dispatchEvent(new w.Event('input', { bubbles: true }));
  el.dispatchEvent(new w.Event('change', { bubbles: true }));
  return true;
}
const HTML = '/home/hatch/workspace/game/platform/platform-v1-test.html';
const startBtn = (pg) => pg.D.querySelector('[data-pr="start"]'); // 2026-11-21 修：PlatRoom 是 body 層 overlay，data-pr 元素不在 #view-sudoku 內（舊 scope 使 R1 全部讀空、斷言 vacuous）
const inSudokuRoom = (pg) => !!pg.D.querySelector('[data-pr-region="roster"]'); // 同上：roster 在殼房間頁 overlay
function exitToLobby(pg) {
  try { pg.w.__PLAT_HOOKS_sudoku.exit(); } catch (e) {}
  pg.w.PLAT_show('home');
}
(async () => {
  const host = loadPageShared(HTML);
  await waitFor(() => typeof host.w.PLAT_show === 'function' && host.w.PlatDock, 60000, 'host shell');
  click(host.w, host.D.querySelector('#lob-go-create'));
  await waitFor(() => host.D.querySelector('#lob-step-nick').style.display === 'block', 30000, 'host nick step');
  setInput(host.w, host.D.querySelector('#lob-name'), '阿主');
  click(host.w, host.D.querySelector('#lob-confirm'));
  await waitFor(() => host.w.__PLAT_NET && host.w.__PLAT_NET.code, 30000, 'host room code');
  const code = host.w.__PLAT_NET.code;
  const guest = loadPageShared(HTML);
  await waitFor(() => typeof guest.w.PLAT_show === 'function' && guest.w.PlatDock, 60000, 'guest shell');
  click(guest.w, guest.D.querySelector('#lob-go-join'));
  await waitFor(() => guest.D.querySelector('#lob-step-nick').style.display === 'block', 30000, 'guest nick step');
  setInput(guest.w, guest.D.querySelector('#lob-code'), code);
  setInput(guest.w, guest.D.querySelector('#lob-name'), '阿客');
  click(guest.w, guest.D.querySelector('#lob-confirm'));
  await waitFor(() => guest.D.querySelector('[data-pr-region="roster"]'), 60000, 'guest roster');
  click(host.w, host.D.querySelector('#lob-step-room [data-rtab="sudoku"]'));
  await sleep(800);
  const mb = host.D.querySelector('[data-hub-mode="brawl"][data-hub-game="sudoku"]');
  console.log('PROBE brawl mode btn found:', !!mb);
  if (mb) { click(host.w, mb); await sleep(1200); }
  const btnState = (pg) => { const b = pg.D.querySelector('[data-pr="start"]'); if (!b) return 'NOBTN'; return 'disabled=' + b.disabled + ' attr=' + b.hasAttribute('disabled') + ' cls=' + b.className.slice(0, 60) + ' text=' + b.textContent.trim(); };
  const inGame = (pg) => !!pg.D.querySelector('#view-sudoku [data-cell], #view-sudoku .sudoku-cell, #view-sudoku canvas');
  const rosterOn = (pg) => !!pg.D.querySelector('[data-pr-region="roster"]');
  console.log('PROBE nobody ready, host btn:', btnState(host));
  console.log('PROBE guest sees (roster area text):', (() => { const r = guest.D.querySelector('[data-pr-region="roster"]'); const wrap = r ? r.closest('[id]') || r.parentElement : null; return wrap ? wrap.textContent.replace(/\s+/g, ' ').slice(0, 200) : 'NOROSTER'; })());
  click(host.w, host.D.querySelector('[data-pr="start"]'));
  await sleep(3000);
  console.log('PROBE after click#1 (nobody ready): rosterOn(host)=', rosterOn(host), 'inGame(host)=', inGame(host), 'btn:', btnState(host));
  console.log('PROBE host view:', host.D.body.getAttribute('data-view'), '| sudoku view children:', (() => { const v = host.D.querySelector('#view-sudoku'); return v ? v.querySelectorAll('*').length : -1; })(), '| guest rosterOn:', rosterOn(guest), '| guest sudoku children:', (() => { const v = guest.D.querySelector('#view-sudoku'); return v ? v.querySelectorAll('*').length : -1; })(), '| host toast:', (() => { const t = [...host.D.querySelectorAll('div')].find(d => /未準備|等待/.test(d.textContent || '') && d.children.length === 0); return t ? t.textContent.trim().slice(0, 40) : 'none'; })());
  click(host.w, host.D.querySelector('[data-pr="ready"]'));
  await sleep(1500);
  console.log('PROBE host-only ready, btn:', btnState(host));
  click(host.w, host.D.querySelector('[data-pr="start"]'));
  await sleep(3000);
  console.log('PROBE after click#2 (host ready only): rosterOn(host)=', rosterOn(host), 'inGame(host)=', inGame(host));
  console.log('PROBE host errors:', host.errors.length, 'guest errors:', guest.errors.length);
  process.exit(0);
})().catch(e => { console.log('FATAL', e && e.stack || e); process.exit(2); });
