// What PyPI says: which files each release has, and which torch each release of a package demands. The demands of a release never change, so only new releases are read.
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { wheel, final, cmp, demand } from './lib.mjs';
import { PACKAGES } from './packages.mjs';
const get = async (u) => { for (let i = 1; ; i++) { try { const r = await fetch(u, { signal: AbortSignal.timeout(60000) }); if (r.status === 404) return null; if (!r.ok) throw new Error(`${r.status} ${u}`); return await r.json(); } catch (e) { if (i > 3) throw e; await new Promise((f) => setTimeout(f, 3000 * i)); } } };
const many = async (l, n, f) => { let i = 0; await Promise.all(Array.from({ length: n }, async () => { while (i < l.length) await f(l[i++]); })); };
const OWN = ['torch', 'torchvision', 'torchaudio'], sorted = (o) => Object.fromEntries(Object.entries(o).sort((a, b) => cmp(a[0], b[0])));

export async function pypi(file) {
  const old = existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : { own: {}, for: {} }, out = { own: {}, for: {} };
  for (const p of [...OWN, ...PACKAGES.map((x) => x.id)]) {
    const own = OWN.includes(p), known = (own ? old.own : old.for)[p] || {};
    let d; try { d = await get(`https://pypi.org/pypi/${p}/json`); if (!d) throw new Error('gone from PyPI'); } catch (e) { if (own) throw e; console.log(`::warning::${p}: ${e.message}, yesterday's data stay`); if (known) out.for[p] = known; continue; }
    const rel = Object.entries(d.releases).filter(([v, f]) => final(v) && f.length && (own || f.some((x) => x.upload_time >= '2020'))), res = {};
    await many(rel, 8, async ([v, files]) => {
      const x = { day: files.map((f) => f.upload_time.slice(0, 10)).sort()[0] };
      if (known[v] && 'need' in known[v]) Object.assign(x, { need: known[v].need, ...(known[v].win !== undefined && { win: known[v].win }), ...(known[v].cuda && { cuda: known[v].cuda }) });
      else {
        const j = await get(`https://pypi.org/pypi/${p}/${v}/json`), req = j?.info.requires_dist, extra = PACKAGES.find((q) => q.id === p)?.extra || '';
        if (p !== 'torch') { try { const [a, b] = ['linux', 'win'].map((sys) => demand(req, 'torch', { sys, extra })); x.need = a; if (b !== a) x.win = b; } catch (e) { console.log(`${p} ${v}: ${e.message}`); x.need = null; } } else { x.need = null; const c = (req || []).map((r) => /^(?:nvidia-cuda-runtime-cu\d+|cuda-toolkit\[[^\]]*\])\s*\(?==([\d.]+)/.exec(r)).find(Boolean); if (c) x.cuda = c[1]; }
      }
      if (files.every((f) => f.yanked)) x.yanked = String(files[0].yanked_reason || 'withdrawn').slice(0, 200);
      const py = files.map((f) => f.requires_python).find(Boolean); if (py && (own || /!=|</.test(py))) x.py = py.replace(/\s/g, '');
      if (own) { x.sys = {}; x.size = {}; for (const f of files) { const w = f.yanked && !x.yanked ? null : wheel(f.filename, 'cpu'); if (!w) continue; const a = (x.sys[w.sys] ??= []); if (!a.includes(w.py)) a.push(w.py); x.size[w.sys] = Math.max(x.size[w.sys] || 0, Math.round(f.size / 1e6));
        const g = /manylinux(1|2010|2014|_(\d+)_(\d+))_x86_64/.exec(f.filename), m = /macosx_(\d+)_(\d+)_arm64/.exec(f.filename); if (g) x.glibc = g[2] ? `${g[2]}.${g[3]}` : { 1: '2.5', 2010: '2.12', 2014: '2.17' }[g[1]]; if (m) { const o = m[1] === '10' || m[2] !== '0' ? `${m[1]}.${m[2]}` : m[1]; if (!x.macos || cmp(o, x.macos) < 0) x.macos = o; if (!x.macosMax || cmp(o, x.macosMax) > 0) x.macosMax = o; } }
        if (x.macosMax === x.macos) delete x.macosMax;
        for (const a of Object.values(x.sys)) a.sort(cmp); }
      res[v] = x;
    });
    const n = Object.keys(known).length; if (n > 5 && Object.keys(res).length < n * 0.8) { console.log(`::warning::${p}: ${Object.keys(res).length} releases instead of ${n}, yesterday's data stay`); (own ? out.own : out.for)[p] = known; continue; }
    (own ? out.own : out.for)[p] = sorted(res);
  }
  writeFileSync(file, `{"own":{${Object.entries(out.own).map(([p, r]) => `\n"${p}":${line(r)}`)}},"for":{${Object.entries(out.for).map(([p, r]) => `\n"${p}":${line(r)}`)}}}\n`); JSON.parse(readFileSync(file, 'utf8'));
  return out;
}
const line = (r) => `{${Object.entries(r).map(([v, x]) => `\n ${JSON.stringify(v)}:${JSON.stringify(x)}`)}}`;
if (import.meta.url === `file://${process.argv[1]}`) await pypi(new URL('./data/pypi.json', import.meta.url).pathname);
