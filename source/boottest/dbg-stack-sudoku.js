const { JSDOM, VirtualConsole } = require('jsdom');
const fs = require('fs');
let html = fs.readFileSync('/home/hatch/workspace/game/platform/platform-v1-test.html', 'utf8');
const mock = require('/home/hatch/workspace/game/boottest/mockpeer.js');
html = html.replace('<script src="https://unpkg.com/peerjs@1.5.2/dist/peerjs.min.js"></script>', () => '<script>' + mock + '</scr' + 'ipt>');
const sleep = ms => new Promise(r => setTimeout(r, ms));
async function waitFor(fn, ms, label) { const t0 = Date.now(); while (Date.now() - t0 < ms) { try { const v = fn(); if (v) return v; } catch (e) {} await sleep(150); } console.log('timeout', label); return null; }
(async () => {
  const vc = new VirtualConsole(); vc.on('jsdomError', e => { if (e.detail && e.detail.stack) console.log('JSDOMERR STACK:', e.detail.stack.split('\n').slice(0, 6).join('\n')); });
  const dom = new JSDOM(html, { url: 'https://localhost/', resources: 'usable', runScripts: 'dangerously', pretendToBeVisual: true, virtualConsole: vc,
    beforeParse(w) { w.scrollTo = () => {}; w.AudioContext = class { constructor() { this.state = 'running'; this.currentTime = 0; this.destination = {}; } createOscillator() { return { type: '', frequency: { setValueAtTime() {} }, connect() {}, start() {}, stop() {} }; } createGain() { return { gain: { setValueAtTime() {}, exponentialRampToValueAtTime() {} }, connect() {} }; } resume() { return Promise.resolve(); } };
      w.addEventListener('error', e => { if (e.error && e.error.stack) console.log('WINERR STACK:', e.error.stack.split('\n').slice(0, 6).join('\n')); }); } });
  const w = dom.window, d = w.document;
  await waitFor(() => (typeof w.PLAT_show === 'function' && w.PlatDock) ? 1 : null, 120000, 'shell');
  w.PLAT_show('sudoku');
  await waitFor(() => d.querySelector('#sudoku-root h1'), 60000, 'home');
  const b = [...d.querySelectorAll('#sudoku-root button')].find(x => (x.textContent || '').includes('單機挑戰')); b.click();
  await waitFor(() => d.querySelector('#plat-setup [data-pse-card]'), 30000, 'setup');
  d.querySelector('#plat-setup [data-pse="start"]').click();
  await sleep(6000);
  console.log('flow done');
  process.exit(0);
})().catch(e => { console.error('ERR', e.message); process.exit(1); });
