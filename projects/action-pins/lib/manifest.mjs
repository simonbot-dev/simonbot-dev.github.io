// Reads the few facts we need from an action.yml, which is text by strangers: taken as text, never run, never trusted as HTML.
import { usesIn } from './uses.mjs';
/** A top-level key with its value, also when the value continues on the next lines. */
export function topKey(text, key) {
  const l = String(text).replace(/^\uFEFF/, '').split(/\r?\n/), i = l.findIndex((x) => new RegExp(`^["']?${key}["']?\\s*:`).test(x)); if (i < 0) return '';
  let v = l[i].slice(l[i].indexOf(':') + 1).trim();
  if (/^[>|][+-]?\d*$/.test(v) || v === '') v = '';
  const more = []; for (let j = i + 1; j < l.length && (/^\s+\S/.test(l[j]) || !l[j].trim()); j++) { if (v === '' || !/^["'].*["']$/.test(v)) more.push(l[j].trim()); }
  v = [v, ...more].join(' ').trim();
  const q = v.match(/^(["'])([\s\S]*)\1$/); if (q) v = q[1] === '"' ? q[2].replace(/\\"/g, '"').replace(/\\n/g, ' ') : q[2].replace(/''/g, "'"); else v = v.replace(/\s+#.*$/, '');
  return v.replace(/\s+/g, ' ').trim();
}
/** {using, inner, image, name, desc}. using: node12 … node24, docker, composite, or '' when unreadable. inner: actions a composite action calls itself. */
export function manifest(text) {
  if (!text) return null;
  const l = String(text).split(/\r?\n/), i = l.findIndex((x) => /^["']?runs["']?\s*:/.test(x)), runs = i < 0 ? [] : l.slice(i + 1).filter((x, k, a) => !a.slice(0, k + 1).some((y) => /^\S/.test(y) && !y.startsWith('#')));
  const val = (k) => (i >= 0 && l[i].match(new RegExp(`\\b${k}\\s*:\\s*["']?([^"',}\\s]+)`))?.[1]) || runs.map((x) => x.match(new RegExp(`^\\s+["']?${k}["']?\\s*:\\s*["']?([^"'#\\s]+)`))?.[1]).find(Boolean) || '';
  const using = val('using').toLowerCase(), inner = using === 'composite' ? [...new Set(usesIn(runs.join('\n')).filter((u) => u.owner || u.docker).map((u) => (u.docker ? u.value : `${u.owner}/${u.repo}${u.path ? `/${u.path}` : ''}@${u.ref}`)))] : [];
  return { using: /^(node\d+|docker|composite)$/.test(using) ? using : '', inner, image: using === 'docker' ? val('image') : '', name: topKey(text, 'name').slice(0, 120), desc: topKey(text, 'description').slice(0, 300) };
}
