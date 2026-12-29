// Pictures and checks of a built site in a real browser, without publishing anything.
// Usage: node kit/shots.mjs <slug> [path ...]      e.g. node kit/shots.mjs example '' p/react/
// Writes dist/<slug>/shots/<page>-{desk,dark,phone}.png and prints errors, sideways scrolling and missing files. --og turns a page into og.png (1200x630).
// Needs Chrome: CHROME=/path, or the one on GitHub's runners. In a sandbox: npm i @sparticuz/chromium in a folder outside the repository; it unpacks to /tmp/chromium.
import { createServer } from 'node:http';
import { readFileSync, writeFileSync, existsSync, mkdirSync, mkdtempSync } from 'node:fs';
import { spawn } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join, extname } from 'node:path';
const [slug, ...rest] = process.argv.slice(2), og = rest.includes('--og'), paths = rest.filter((p) => p !== '--og'), dir = `dist/${slug}/_site`, base = JSON.parse(readFileSync(slug === 'hub' ? 'hub/site.json' : `projects/${slug}/site.json`, 'utf8')).base;
const type = { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.woff2': 'font/woff2', '.xml': 'application/xml' };
const missing = new Set(), srv = createServer((q, r) => { let p = decodeURIComponent(new URL(q.url, 'http://x').pathname).slice(base.length); if (p.endsWith('/')) p += 'index.html'; const f = join(dir, p); if (!existsSync(f)) { missing.add(q.url); r.writeHead(404).end(); return; } r.writeHead(200, { 'content-type': type[extname(f)] || 'text/plain' }).end(readFileSync(f)); }).listen(0);
const chrome = process.env.CHROME || ['/tmp/chromium', '/usr/bin/google-chrome', '/usr/bin/chromium'].find(existsSync); if (!chrome) throw new Error('no Chrome found, set CHROME');
const p = spawn(chrome, ['--headless=new', '--no-sandbox', '--disable-gpu', '--hide-scrollbars', '--remote-debugging-port=0', `--user-data-dir=${mkdtempSync(join(tmpdir(), 'chr-'))}`, 'about:blank'], { stdio: ['ignore', 'ignore', 'pipe'] });
const ws = new WebSocket(await new Promise((ok) => { let s = ''; p.stderr.on('data', (d) => { s += d; const m = s.match(/ws:\/\/\S+/); if (m) ok(m[0]); }); })); await new Promise((r) => { ws.onopen = r; });
let n = 0, bad = 0; const wait = new Map(), on = []; ws.onmessage = ({ data }) => { const m = JSON.parse(data); if (m.id) { wait.get(m.id)(m.result || m.error); wait.delete(m.id); } else for (const f of on) f(m); };
const cdp = (method, params = {}, sessionId) => new Promise((ok) => { wait.set(++n, ok); ws.send(JSON.stringify({ id: n, method, params, sessionId })); });
const { targetId } = await cdp('Target.createTarget', { url: 'about:blank' }), { sessionId } = await cdp('Target.attachToTarget', { targetId, flatten: true }), tab = (m, x) => cdp(m, x, sessionId);
const errors = []; on.push((m) => { if (m.method === 'Runtime.exceptionThrown') errors.push(m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text); if (m.method === 'Log.entryAdded' && m.params.entry.level === 'error') errors.push(m.params.entry.text); });
await tab('Page.enable'); await tab('Runtime.enable'); await tab('Log.enable'); mkdirSync(`dist/${slug}/shots`, { recursive: true });
for (const path of paths.length ? paths : ['']) for (const [name, width, height, scheme] of og ? [['og', 1200, 630, 'light']] : [['desk', 1280, 900, 'light'], ['dark', 1280, 900, 'dark'], ['phone', 390, 844, 'light']]) {
  await tab('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: name === 'phone' ? 2 : 1, mobile: name === 'phone' }); await tab('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value: scheme }] });
  const loaded = new Promise((r) => { const f = (m) => { if (m.method === 'Page.loadEventFired') { on.splice(on.indexOf(f), 1); r(); } }; on.push(f); }); await tab('Page.navigate', { url: `http://localhost:${srv.address().port}${base}/${path}` }); await loaded; await new Promise((r) => setTimeout(r, 250));
  const { result } = await tab('Runtime.evaluate', { returnByValue: true, expression: '[document.documentElement.scrollWidth, innerWidth, document.documentElement.scrollHeight]' }), [sw, iw, sh] = result.value;
  const file = og ? `projects/${slug}/og.png` : `dist/${slug}/shots/${path.replace(/\/$/, '').replace(/[^a-z0-9]+/gi, '_') || 'home'}-${name}.png`;
  const { data } = await tab('Page.captureScreenshot', og ? {} : { captureBeyondViewport: true, clip: { x: 0, y: 0, width: iw, height: Math.min(sh, 2600), scale: 1 } }); writeFileSync(file, Buffer.from(data, 'base64'));
  if (sw > iw + 1) { bad++; console.log(`PROBLEM ${name} /${path}: page is ${sw} px wide in a ${iw} px window`); } console.log(file, `${sh} px tall`);
}
for (const e of [...new Set(errors)]) { bad++; console.log('PROBLEM', e.slice(0, 200)); } for (const m of missing) { bad++; console.log('PROBLEM missing', m); }
ws.close(); p.kill(); srv.close(); process.exit(bad ? 1 : 0);
