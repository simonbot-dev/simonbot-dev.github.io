// Resolves every install line of the site with uv, without downloading the packages: do all files and everything they need really exist for that Python and system?
// Results stay in data/tested.json, so only new lines are tried, newest torch first, as many as the time allows. Usage: node verify.mjs [pypi|index] [seconds at most]
import { readFileSync, writeFileSync, existsSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawn } from 'node:child_process';
import { cmp } from './lib.mjs';
import { model, args, INDEX } from './model.mjs';
const here = new URL('./', import.meta.url).pathname, file = `${here}data/tested.json`, read = (f) => JSON.parse(readFileSync(`${here}data/${f}`, 'utf8'));
const PLATFORM = { linux: 'x86_64-manylinux_2_28', arm: 'aarch64-manylinux_2_28', win: 'x86_64-pc-windows-msvc', mac: 'aarch64-apple-darwin', macintel: 'x86_64-apple-darwin' };
/** Oldest and newest Python of every system, and all between where the two did not agree: [key, set, build, sys, py]. The site shows a line only for lists of packages that passed. */
const mixed = (r) => r.includes('no') || (r.includes('index') && r.includes('extra'));
export function* lines(m, old = {}) { for (const t of m.torch) for (const [b, x] of Object.entries(t.builds)) for (const [sys, pys] of Object.entries(x.sys)) {
  if (!PLATFORM[sys] || (b !== 'pypi' && sys.startsWith('mac'))) continue; const seen = new Map();
  for (const py of pys.filter((p) => /^3\.\d+$/.test(p) && cmp(p, '3.7') >= 0)) { const s = m.set(t.v, b, sys, py), k = args(s, b); seen.set(k, [...(seen.get(k) || []), [s, py]]); }
  for (const [k, l] of seen) for (const [s, py] of l.length > 1 && !mixed(l.map(([, p]) => old[`${k} ${sys} ${p}`]?.[0])) ? [l[0], l.at(-1)] : l) yield [`${k} ${sys} ${py}`, s, b, sys, py];
} }
// From ROCm 7.14 on, torch asks for AMD's package "rocm", which exists only as source. We never run foreign code here, so that one package is taken out of the sum and the result is marked 'src'.
const without = join(mkdtempSync(join(tmpdir(), 'uv-')), 'override.txt'); writeFileSync(without, "rocm ; python_version < '3'\n");
const uv = (s, b, form, sys, py, more = []) => new Promise((ok) => {
  const base = b === 'pypi' ? [] : form === 'extra' ? ['--extra-index-url', INDEX + b] : ['--index-url', INDEX + b];
  const p = spawn('uv', ['pip', 'compile', '-', '--quiet', '--no-header', '--no-annotate', '--only-binary', ':all:', '--index-strategy', 'unsafe-best-match', '--python-version', py, '--python-platform', PLATFORM[sys], ...base, ...more], { env: { ...process.env, UV_PYTHON_DOWNLOADS: 'never', ...(sys.startsWith('mac') && { MACOSX_DEPLOYMENT_TARGET: '15.0' }) } });
  let out = '', err = ''; p.stdout.on('data', (d) => { out += d; }); p.stderr.on('data', (d) => { err += d; }); const stop = setTimeout(() => { p.kill('SIGKILL'); }, 90000); p.on('error', (e) => ok(e.message)); p.on('close', (c, sig) => { clearTimeout(stop); ok(sig ? 'timed out' : c ? err.replace(/\s+/g, ' ').slice(0, 400) || `exit ${c}` : s.every(([n, v]) => new RegExp(`^${n}==${v.replace(/\./g, '\\.')}(\\+\\S+)?$`, 'm').test(out)) ? null : 'other version chosen'); });
  p.stdin.end(s.map(([n, v]) => `${n}==${v}${form === 'extra' ? `+${b}` : ''}`).join('\n'));
});
const NET = /error sending|timed? ?out|connect|failed to fetch|\b5\d\d\b [A-Z]/i;
export async function verify(which, seconds = 1e6) { const from = Date.now(), over = () => (Date.now() - from) / 1000 > seconds;
  const m = model(read('wheels.json'), read('pypi.json')), old = existsSync(file) ? read('tested.json') : {}, all = [...lines(m, old)], out = {}, day = new Date().toISOString().slice(0, 10);
  for (const [k] of all) if (old[k]) out[k] = old[k]; // lines that no longer exist fall out
  const retry = (o) => !o || (o[0] === 'no' && (Date.now() - Date.parse(o[1])) / 864e5 >= 7), todo = all.filter(([k, , b]) => (b === 'pypi') === (which === 'pypi') && retry(out[k])), bad = []; let tried = 0;
  let i = 0; await Promise.all(Array.from({ length: 12 }, async () => { while (i < todo.length && !over()) { tried++; const [k, s, b, sys, py] = todo[i++]; let e = await uv(s, b, 'index', sys, py), form = 'index', src = false; if (e && /rocm\[[\w-]+\]\S* has no usable wheels/.test(e)) { e = await uv(s, b, 'index', sys, py, ['--override', without]); if (e && !NET.test(e)) { form = 'extra'; e = await uv(s, b, 'extra', sys, py, ['--override', without]); } src = !e; }
    if (e && b !== 'pypi' && form === 'index' && !NET.test(e)) { const e2 = await uv(s, b, 'extra', sys, py); if (!e2) { e = null; form = 'extra'; } }
    if (e && NET.test(e)) { bad.push(`network: ${k}`); continue; } out[k] = e ? ['no', day, e] : [form, day, ...(src ? ['src'] : [])]; if (e) bad.push(`${k}\n     ${e}`); } }));
  writeFileSync(file, `{${Object.entries(out).map(([k, v]) => `\n${JSON.stringify(k)}:${JSON.stringify(v)}`)}\n}\n`);
  console.log(`${which}: ${all.filter(([, , b]) => (b === 'pypi') === (which === 'pypi')).length} lines, ${tried} of ${todo.length} open ones tried in ${Math.round((Date.now() - from) / 1000)} s, ${bad.length} failed; form extra: ${Object.values(out).filter((x) => x[0] === 'extra').length}`); console.log(bad.slice(0, 25).map((x) => x.slice(0, 420)).join('\n')); return out;
}
if (import.meta.url === `file://${process.argv[1]}`) await verify(process.argv[2] || 'pypi', +process.argv[3] || 1e9);
