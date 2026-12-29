// Reading and reckoning, no network: wheel names, version order, version demands ("torch>=2.6,<3"), markers.

/** Order of versions by their numbers. Good enough for final releases, which is all we keep. */
export const nums = (v) => (String(v).split('+')[0].match(/\d+/g) || []).map(Number);
export const cmp = (a, b) => { const x = nums(a), y = nums(b); for (let i = 0; i < Math.max(x.length, y.length); i++) { const d = (x[i] || 0) - (y[i] || 0); if (d) return d; } return 0; };
export const newest = (l) => [...l].sort((a, b) => cmp(b, a));
export const final = (v) => /^\d+(\.\d+)*(\.post\d+)?$/.test(v);
export const minor = (v) => nums(v).slice(0, 2).join('.');

/** torch-2.6.0+cu124-cp312-cp312-manylinux_2_28_x86_64.whl → {pkg, version, build, py, sys}; null for anything we do not know for sure. */
export function wheel(file, folder = '') {
  const m = /^([A-Za-z0-9_]+)-(\d[\w.]*?)(?:\+([\w.]+))?(?:-(\d+))?-([\w.]+)-([\w.]+)-([\w.]+)\.whl$/.exec(file); if (!m) return null;
  const [, pkg, version, local, , pytag, abi, plat] = m; if (!final(version)) return null;
  const tag = local || folder; if (!/^(cpu|xpu|cu\d+|rocm[\d.]+)$/.test(tag)) return null; // odd extra builds such as cpu.cxx11.abi are left out
  const sys = plat.split('.').map((p) => (/linux.*x86_64$/.test(p) ? 'linux' : /linux.*aarch64$/.test(p) ? 'arm' : p === 'win_amd64' ? 'win' : p === 'win_arm64' ? 'winarm' : /^macosx.*(arm64|universal2)$/.test(p) ? 'mac' : /^macosx.*x86_64$/.test(p) ? 'macintel' : null)).find(Boolean); if (!sys) return null;
  if (pytag === 'py3' && abi === 'none') return { pkg: pkg.toLowerCase(), version, build: tag, py: '*', sys }; // one file for every Python its metadata allows
  const pys = pytag.split('.').flatMap((t) => { const p = /^cp(\d)(\d+)$/.exec(t); return p ? [`${p[1]}.${p[2]}${/^cp\d+t$/.test(abi) ? 't' : ''}${abi === 'abi3' || abi === 'abi3t' ? '+' : ''}`] : []; }); if (!pys.length) return null;
  return { pkg: pkg.toLowerCase(), version, build: tag, py: pys[0], sys };
}
/** Links of a package index page: [file name, folder on the server]. Text from the index is never used for anything but this pattern. */
export const links = (html, base) => [...html.matchAll(/<a\s[^>]*?href="([^"#]+)[^"]*"[^>]*>([^<]*)<\/a>/g)].map(([, href]) => { let u; try { u = new URL(href, base); } catch { return null; } const p = decodeURIComponent(u.pathname).split('/'); return [p.at(-1), p.at(-2)]; }).filter(Boolean);

/** One clause list such as "<3,>=2.6" or "(==1.2.0)". Local parts are ignored: 2.6.0+cu124 satisfies ==2.6.0. */
export const clauses = (spec) => String(spec || '').replace(/[()\s]/g, '').split(',').filter(Boolean).map((c) => { const m = /^(===|==|!=|>=|<=|~=|<|>)([\w.*+!-]+)$/.exec(c); if (!m) throw new Error(`cannot read ${c}`); return [m[1], m[2].split('+')[0]]; });
export const fits = (v, spec) => clauses(spec).every(([op, w]) => {
  if (w.endsWith('.*')) { const p = nums(w.slice(0, -2)), same = p.every((n, i) => (nums(v)[i] || 0) === n); return op === '!=' ? !same : same; }
  const pre = /(a|b|rc|dev)\d*$/.test(w), c = pre && !cmp(v, w.replace(/(a|b|rc|\.?dev)\d*$/, '')) ? 1 : cmp(v, w.replace(/(a|b|rc|\.?dev)\d*$/, ''));
  if (op === '~=') { const p = nums(w).slice(0, -1); return c >= 0 && p.every((n, i) => (nums(v)[i] || 0) === n); }
  return { '==': c === 0, '===': c === 0, '!=': c !== 0, '>=': c >= 0, '<=': c <= 0, '<': c < 0, '>': c > 0 }[op];
});

/** Environment markers: 'sys_platform == "win32" and extra == "torch"'. */
export function marker(text, env) {
  const t = text.match(/"[^"]*"|'[^']*'|\(|\)|===|==|!=|>=|<=|~=|<|>|not\s+in|[\w.]+/g) || []; let i = 0;
  const value = () => { const x = t[i++]; if (/^["']/.test(x)) return [x.slice(1, -1), false]; if (!(x in env)) throw new Error(`unknown marker ${x}`); return [env[x], /version/.test(x)]; };
  const atom = () => { if (t[i] === '(') { i++; const r = or(); i++; return r; } const [a, va] = value(), op = t[i++].replace(/\s+/, ' '), [b, vb] = value(); if (op === 'in') return b.includes(a); if (op === 'not in') return !b.includes(a); return va || vb ? (va ? fits(a, op + b) : fits(b, op + a)) : op === '==' ? a === b : op === '!=' ? a !== b : (() => { throw new Error(`cannot read ${text}`); })(); };
  const and = () => { let r = atom(); while (t[i] === 'and') { i++; const x = atom(); r = r && x; } return r; };
  const or = () => { let r = and(); while (t[i] === 'or') { i++; const x = and(); r = r || x; } return r; };
  return or();
}
export const ENV = { linux: { sys_platform: 'linux', platform_system: 'Linux', platform_machine: 'x86_64', os_name: 'posix' }, win: { sys_platform: 'win32', platform_system: 'Windows', platform_machine: 'AMD64', os_name: 'nt' }, mac: { sys_platform: 'darwin', platform_system: 'Darwin', platform_machine: 'arm64', os_name: 'posix' } };
/** What a release demands of `name` on a system: "" = any version, null = not needed at all. */
export function demand(requires, name, { sys = 'linux', py = '3.12', extra = '' } = {}) {
  const env = { ...ENV[sys], python_version: py, python_full_version: `${py}.0`, implementation_name: 'cpython', platform_python_implementation: 'CPython', platform_release: '', platform_version: '', extra }, out = [];
  for (const r of requires || []) { const m = /^([\w.-]+)\s*(?:\[[^\]]*\])?\s*([^;]*?)\s*(?:;\s*(.*))?$/.exec(r); if (!m || m[1].toLowerCase().replace(/_/g, '-') !== name) continue; if (m[3] && !marker(m[3], env)) continue; out.push(m[2].replace(/[()\s]/g, '')); }
  return out.length ? [...new Set(out.flatMap((s) => s.split(',')).filter(Boolean))].sort((a, b) => '~=><!'.indexOf(a[0]) - '~=><!'.indexOf(b[0])).join(',') : null;
}

/** RELEASE.md → {'2.16': {cu132: 'Turing, Ampere, Hopper, Blackwell'}}, from the table for x86 machines. */
export function families(md) {
  const out = {}, m = /For Release ([\d., and]+?) PyTorch Supports following CUDA Architectures:([\s\S]*?)aarch64/.exec(md); if (!m) throw new Error('table not found');
  const row = {}; for (const [, c, l] of m[2].matchAll(/^\|\s*(\d+\.\d+)\.\d+\s*\|([^|]+)\|/gm)) { const names = [...l.matchAll(/([A-Z][a-z]+)\s*\(/g)].map((x) => x[1]); if (names.length) row[`cu${c.replace('.', '')}`] = names.join(', '); }
  if (!Object.keys(row).length) throw new Error('table is empty'); for (const v of m[1].match(/\d+\.\d+/g)) out[v] = row; return out;
}
