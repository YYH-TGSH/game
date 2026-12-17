const { JSDOM, VirtualConsole } = require('jsdom');
const fs = require('fs');
let html = fs.readFileSync('/home/hatch/workspace/game/platform/platform-v1-test.html', 'utf8');
const mock = require('../mockpeer.js');
html = html.replace('<script src="https://unpkg.com/peerjs@1.5.2/dist/peerjs.min.js"></script>', () => '<script>' + mock + '</scr' + 'ipt>');
const sleep = ms => new Promise(r => setTimeout(r, ms));
async function waitFor(fn, ms, label) { const t0 = Date.now(); while (Date.now() - t0 < ms) { try { const v = fn(); if (v) return v; } catch (e) {} await sleep(200); } console.log('  (timeout: ' + label + ')'); return null; }
const vc = new VirtualConsole(); vc.on('jsdomError', () => {}); vc.on('error', () => {});
const dom = new JSDOM(html, { url: 'https://localhost/', resources: 'usable', runScripts: 'dangerously', pretendToBeVisual: true, virtualConsole: vc, beforeParse(w) { w.__SHARED_REG__ = {}; w.scrollTo = () => {}; w.AudioContext = class { constructor() { this.state = 'running'; this.currentTime = 0; this.destination = {}; } createOscillator() { return { type: '', frequency: { setValueAtTime() {} }, connect() {}, start() {}, stop() {} }; } createGain() { return { gain: { setValueAtTime() {}, exponentialRampToValueAtTime() {} }, connect() {} }; } resume() { return Promise.resolve(); } }; } });
const w = dom.window, D = dom.window.document;
(async () => {
  await waitFor(() => (typeof w.PLAT_show === 'function' && w.PlatDock) ? 1 : null, 120000, 'shell');
  w.PLAT_show('hashi');
  await sleep(2500);
  const view = D.querySelector('#view-hashi');
  const solo = [...view.querySelectorAll('button')].find(b => (b.textContent || '').includes('單機挑戰'));
  solo.dispatchEvent(new w.MouseEvent('click', { bubbles: true }));
  await sleep(1200);
  const btns = [...view.querySelectorAll('button')].filter(b => (b.textContent || '').includes('史詩'));
  console.log('史詩 buttons:', btns.length, btns.map(b => (b.textContent || '').trim().slice(0, 30)));
  const t0 = Date.now();
  if (btns.length) btns[btns.length - 1].dispatchEvent(new w.MouseEvent('click', { bubbles: true }));
  const n = await waitFor(() => { const c = view.querySelectorAll('circle').length; return c > 150 ? c : null; }, 60000, 'islands>150 circles');
  console.log('circles:', n, 'e2eMs:', Date.now() - t0, 'nodes:', view.querySelectorAll('*').length);
  process.exit(0);
})().catch(e => { console.error('FATAL', e); process.exit(2); });
