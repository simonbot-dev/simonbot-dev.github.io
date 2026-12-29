// Reading Debian-style package lists: versions, stanzas, release files. No network in here.
import { spawnSync } from 'node:child_process';
import { gunzipSync } from 'node:zlib';

const order = (c) => (c === undefined ? 0 : c === '~' ? -1 : /[0-9]/.test(c) ? 0 : /[a-zA-Z]/.test(c) ? c.charCodeAt(0) : c.charCodeAt(0) + 256);
const part = (a, b) => { let i = 0, j = 0; while (i < a.length || j < b.length) {
  while ((i < a.length && !/\d/.test(a[i])) || (j < b.length && !/\d/.test(b[j]))) { const x = order(a[i]), y = order(b[j]); if (x !== y) return x - y; i++; j++; }
  let x = '', y = ''; while (/\d/.test(a[i] ?? '')) x += a[i++]; while (/\d/.test(b[j] ?? '')) y += b[j++];
  x = x.replace(/^0+/, ''); y = y.replace(/^0+/, ''); if (x.length !== y.length) return x.length - y.length; if (x !== y) return x < y ? -1 : 1;
} return 0; };
const split = (v) => { const e = v.indexOf(':'), r = v.lastIndexOf('-'); return [Number(e > 0 ? v.slice(0, e) : 0), v.slice(e + 1, r > e ? r : undefined), r > e ? v.slice(r + 1) : '']; };
/** Compares two package versions the way dpkg does. */
export const cmp = (a, b) => { const [e, u, r] = split(a), [f, w, s] = split(b); return e - f || part(u, w) || part(r, s); };
/** 2:8.39-15build1 -> 8.39 */
export const upstream = (v) => split(v || '')[1].replace(/[+~](dfsg|ds|repack|really|git|svn|~).*$/i, '').replace(/[+~]$/, '');

const WANT = new Set(['Package', 'Version', 'Source', 'Section', 'Provides', 'Replaces', 'Breaks', 'Conflicts', 'Depends', 'Description', 'Architecture', 'Homepage']);
/** Calls fn once per stanza with the fields above (first lines only). */
export function stanzas(text, fn, want = WANT) {
  let p = null, i = 0; const n = text.length;
  while (i < n) {
    let j = text.indexOf('\n', i); if (j < 0) j = n;
    if (j === i || (j === i + 1 && text[i] === '\r')) { if (p) { fn(p); p = null; } }
    else { const c = text.charCodeAt(i); if (c !== 32 && c !== 9) { const x = text.indexOf(':', i); if (x > 0 && x < j) { const k = text.slice(i, x); if (want.has(k)) (p ||= {})[k] = text.slice(x + 1, j).trim(); } } }
    i = j + 1;
  }
  if (p) fn(p);
}
/** "libc6 (>= 2.1), foo | bar" -> [['libc6', '>=', '2.1'], ['foo']] (alternatives flattened) */
export const rel = (s) => (s ? s.split(/[,|]/).map((x) => x.trim().match(/^([a-z0-9][a-z0-9+.-]+)(?::\w+)?(?:\s*\(([<>=]+)\s*([^)]+)\))?/i)).filter(Boolean).map((m) => (m[2] ? [m[1], m[2], m[3]] : [m[1]])) : []);
/** The checksums in a Release or InRelease file: {path: [sha256, size]}, plus its head fields. */
export function release(text) {
  const head = {}, files = {}; let block = '';
  for (const l of text.split('\n')) {
    if (l[0] === ' ') { const [sum, size, path] = l.trim().split(/\s+/); if (path && (block === 'SHA256' || block === 'SHA512')) (files[path] ||= {})[block] = [sum, Number(size)]; continue; }
    const m = l.match(/^([A-Za-z0-9-]+):\s*(.*)$/); if (!m) continue; block = m[1]; if (m[2]) head[m[1]] ??= m[2];
  }
  return { head, files };
}
/** Bytes of Packages, Packages.gz, .xz or .bz2 -> text */
export function unpack(buf, name) {
  if (/\.gz$/.test(name)) return gunzipSync(buf, { maxOutputLength: 1e9 }).toString();
  const tool = /\.xz$/.test(name) ? 'xz' : /\.bz2$/.test(name) ? 'bzip2' : null; if (!tool) return buf.toString();
  const r = spawnSync(tool, ['-dc'], { input: buf, maxBuffer: 1e9 }); if (r.status !== 0) throw new Error(`${tool}: ${String(r.stderr).slice(0, 200)}`);
  return r.stdout.toString();
}
