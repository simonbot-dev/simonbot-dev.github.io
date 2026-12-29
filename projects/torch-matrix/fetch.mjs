// Looks at the package index once a day and writes data/wheels.json: package → version → build → system → Pythons. Written last, so a failure leaves yesterday's.
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { links, wheel, cmp, families } from './lib.mjs';
import { pypi } from './pypi.mjs';
import { verify } from './verify.mjs';
const here = new URL('./', import.meta.url).pathname, INDEX = 'https://download.pytorch.org/whl/';
const text = async (u) => { for (let i = 1; ; i++) { try { const r = await fetch(u, { signal: AbortSignal.timeout(60000) }); if (!r.ok) throw new Error(`${r.status} ${u}`); return await r.text(); } catch (e) { if (i > 3) throw e; await new Promise((f) => setTimeout(f, 3000 * i)); } } };
const out = {}, odd = new Map(), dis = [];
for (const p of ['torch', 'torchvision', 'torchaudio']) {
  const html = await text(`${INDEX}${p}/`), l = links(html, `${INDEX}${p}/`); if (l.length < 500) throw new Error(`${p}: only ${l.length} files`);
  console.log(p, l.length, 'files');
  for (const [f, folder] of l) { const w = wheel(f, folder); if (!w || w.pkg !== p) { const k = f.replace(/\d+/g, '#'); odd.set(k, [(odd.get(k)?.[0] || 0) + 1, f, folder]); continue; } if (w.build !== folder) dis.push(`${folder}/${f}`);
    (((out[p] ??= {})[w.version] ??= {})[w.build] ??= {})[w.sys] ??= []; const a = out[p][w.version][w.build][w.sys]; if (!a.includes(w.py)) a.push(w.py); }
}
console.log('file name patterns left out (old, foreign or unfinished builds):', [...odd.values()].sort((a, b) => b[0] - a[0]).map(([n, f]) => `${n}x ${f}`).slice(0, 12).join(', ')); if (dis.length) console.log('::warning::folder differs from the name', dis.slice(0, 5));
for (const p of Object.keys(out)) out[p] = Object.fromEntries(Object.entries(out[p]).sort((a, b) => cmp(a[0], b[0])).map(([v, b]) => [v, Object.fromEntries(Object.entries(b).map(([t, s]) => [t, Object.fromEntries(Object.entries(s).map(([k, a]) => [k, a.sort(cmp)]))]))]));
mkdirSync(`${here}data`, { recursive: true }); writeFileSync(`${here}data/wheels.json`, JSON.stringify(out).replace(/("[\d.]+(?:\.post\d+)?":\{"(?:cpu|cu|rocm|xpu))/g, '\n$1') + '\n');
// Day on which a build of a torch release first showed up here. 0 = it was there when we first looked.
const seenFile = `${here}data/seen.json`, seen = existsSync(seenFile) ? JSON.parse(readFileSync(seenFile, 'utf8')) : null, today = new Date().toISOString().slice(0, 10), now = {};
for (const [v, b] of Object.entries(out.torch)) for (const t of Object.keys(b)) now[`${v} ${t}`] = seen ? seen[`${v} ${t}`] ?? today : 0;
writeFileSync(seenFile, JSON.stringify(now).replace(/,/g, ',\n') + '\n');
// Card families each CUDA build was compiled for: a table in PyTorch's own RELEASE.md. It names the release it speaks of; older ones are kept.
try { const { ARCH } = await import('./facts.mjs'), f = `${here}data/arch.json`, a = existsSync(f) ? JSON.parse(readFileSync(f, 'utf8')) : Object.fromEntries(Object.entries(ARCH).map(([k, { src, ...x }]) => [k, x])); Object.assign(a, families(await text('https://raw.githubusercontent.com/pytorch/pytorch/main/RELEASE.md'))); writeFileSync(f, JSON.stringify(a, null, 1) + '\n'); } catch (e) { console.log(`::warning::card families: ${e.message}`); }
await pypi(`${here}data/pypi.json`);
// Every install line is resolved once with uv. Without uv nothing is lost: new lines just stay off the site until a later day.
try { execFileSync('python3', ['-m', 'pip', 'install', '--quiet', '--user', '--break-system-packages', 'uv==0.11.32'], { stdio: 'inherit' }); process.env.PATH += `:${process.env.HOME}/.local/bin`; for (const w of ['pypi', 'index']) for (const s of [900, 240]) await verify(w, s); } catch (e) { console.log(`::warning::lines not tested: ${e.message}`); }
writeFileSync(`${here}data/looked.json`, JSON.stringify({ day: new Date().toISOString().slice(0, 10) }) + '\n'); // last: only a complete look counts
