const { JSDOM, VirtualConsole } = require('jsdom');
const fs = require('fs');
const mock = require('./mockpeer.js');
async function waitFor(fn, ms, label) { const t0 = Date.now(); while (Date.now() - t0 < ms) { try { const v = fn(); if (v) return v; } catch (e) {} await new Promise(r => setTimeout(r, 120)); } console.log('⏱', label); return null; }
const sleep = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  const html = fs.readFileSync('/home/hatch/workspace/game/platform/platform-v1-test.html', 'utf8')
    .replace('<script src="https://unpkg.com/peerjs@1.5.2/dist/peerjs.min.js"></script>', () => '<script>' + mock + '</scr' + 'ipt>');
  const vc = new VirtualConsole(); vc.on('jsdomError', () => {});
  const dom = new JSDOM(html, { url: 'https://localhost/', runScripts: 'dangerously', resources: 'usable', pretendToBeVisual: true, virtualConsole: vc,
    beforeParse(window) { window.__SHARED_REG__ = {}; window.scrollTo = () => {}; } });
  const w = dom.window, d = dom.window.document;
  const clickEl = (el) => { if (el) el.dispatchEvent(new w.MouseEvent('click', { bubbles: true })); return !!el; };
  await waitFor(() => (typeof w.PLAT_show === 'function' && w.__PLAT_NET) ? true : null, 120000, 'shell');
  w.PLAT_show('lobby');
  clickEl(d.querySelector('#lob-go-create'));
  await waitFor(() => d.querySelector('#lob-step-nick').style.display !== 'none', 30000, 'nick');
  d.querySelector('#lob-name').value = '房主甲'; clickEl(d.querySelector('#lob-confirm'));
  await waitFor(() => { const rm = d.querySelector('#lob-step-room'); return rm && rm.style.display === 'block' ? rm : null; }, 60000, 'room');
  await sleep(1000);
  const dump = (label) => {
    const room = d.querySelector('#lob-step-room');
    const vis = [...room.querySelectorAll('button')].filter(b => b.offsetParent !== null || b.style.display !== 'none');
    console.log('== ' + label + ' ==');
    console.log('buttons:', [...room.querySelectorAll('button')].map(b => b.textContent.trim().slice(0, 22)).filter(Boolean).join(' | '));
    const pr = room.querySelector('[data-pr-region="roster"]') || room.querySelector('#hub-room');
    console.log('roomTab =', w.__PLAT_NET.roomTab, ' armed =', JSON.stringify(w.__PLAT_NET.armed));
  };
  dump('數獨分頁（預設）');
  const tab = [...d.querySelectorAll('#lob-step-room button')].find(b => b.textContent.includes('錦標賽'));
  clickEl(tab); await sleep(1200);
  dump('錦標賽分頁');
  process.exit(0);
})().catch(e => { console.error('FATAL', e); process.exit(2); });
