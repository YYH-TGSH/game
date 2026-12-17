// CDP 幾何量測驅動：node cdp-measure.js <exprFile> [waitMs] [win]
// 啟動自己的 headless Chrome（port 9333、獨立 profile），導向 platform-site/index.html（file://），執行 expr 並印出 JSON。
const WebSocket = require('ws');
const http = require('http');
const fs = require('fs');
const { execSync, spawn } = require('child_process');
const [exprFile, waitMsArg, winArg] = process.argv.slice(2);
const WAIT = parseInt(waitMsArg || '4000');
function getJson(path) { return new Promise((resolve, reject) => { http.get({ host: '127.0.0.1', port: 9333, path }, res => { let d = ''; res.on('data', c => d += c); res.on('end', () => { try { resolve(JSON.parse(d)); } catch (e) { reject(e); } }); }).on('error', reject); }); }
const sleep = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  let up = false;
  try { await getJson('/json/version'); up = true; } catch (e) {}
  if (!up) {
    const proc = spawn('/opt/meta-chromium/chrome', ['--headless=new', '--disable-gpu', '--no-sandbox', '--disable-dev-shm-usage', '--no-proxy-server', '--remote-debugging-port=9333', '--user-data-dir=/tmp/chrome-prof-plat', '--window-size=' + (winArg || '420,900'), 'about:blank'], { detached: true, stdio: 'ignore' });
    proc.unref();
    for (let i = 0; i < 20 && !up; i++) { await sleep(600); try { await getJson('/json/version'); up = true; } catch (e) {} }
  }
  if (!up) { console.error('CDP DOWN'); process.exit(2); }
  const targets = await getJson('/json/list');
  let target = targets.find(t => t.type === 'page');
  if (!target) target = await getJson('/json/new?about:blank');
  const ws = new WebSocket(target.webSocketDebuggerUrl, { perMessageDeflate: false });
  let id = 0; const pending = new Map();
  const send = (method, params = {}) => new Promise((resolve, reject) => { const mid = ++id; pending.set(mid, { resolve, reject }); ws.send(JSON.stringify({ id: mid, method, params })); });
  ws.on('message', raw => { const msg = JSON.parse(raw); if (msg.id && pending.has(msg.id)) { const p = pending.get(msg.id); pending.delete(msg.id); msg.error ? p.reject(new Error(JSON.stringify(msg.error))) : p.resolve(msg.result); } });
  await new Promise(r => ws.on('open', r));
  await send('Page.enable');
  await send('Page.navigate', { url: 'file:///home/hatch/workspace/game/platform-site/index.html' });
  await sleep(WAIT);
  const expr = fs.readFileSync(exprFile, 'utf-8');
  const res = await send('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true });
  if (res.exceptionDetails) console.log('EXC:', JSON.stringify(res.exceptionDetails).slice(0, 800));
  else console.log(JSON.stringify(res.result.value, null, 1));
  process.exit(0);
})().catch(e => { console.error('ERR', e.message); process.exit(1); });
