// What a missing package turned into, and why it went. Only from evidence: every answer carries the kind of proof it rests on.
import { cmp } from './deb.mjs';

/** For one release: who provides or replaces which name (only names that were real packages somewhere). */
export function relations({ map, refs }, known, past) {
  const prov = new Map(), repl = new Map(), bySource = new Map(), byShape = new Map(), put = (m, k, v) => (m.get(k) || m.set(k, []).get(k)).push(v);
  for (const [n, p] of map) {
    if (!/contrib|non-free$/.test(p.c)) { // Debian does not search these two by default
      for (const [x] of p.pr || []) if (x !== n && known.has(x) && !prov.get(x)?.includes(n)) put(prov, x, n);
      for (const [x, op, v] of p.re || []) if (x !== n && known.has(x)) put(repl, x, [n, op, v]);
    }
    put(bySource, p.s, n); if (/\d/.test(n)) put(byShape, shape(n), n);
  }
  return { map, refs, prov, repl, bySource, byShape, past };
}
export const shape = (n) => n.replace(/(t64|v5)(?=$|-)/g, '').replace(/\d+(\.\d+)*/g, '#');
const tokens = (n) => n.replace(/(t64|v5)(?=$|-)/g, '').match(/\d+(\.\d+)*/g) || [];
const newer = (a, b) => { const x = a.split('.').map(Number), y = b.split('.').map(Number); for (let i = 0; i < Math.max(x.length, y.length); i++) if ((x[i] ?? 0) !== (y[i] ?? 0)) return (x[i] ?? 0) - (y[i] ?? 0); return 0; };

/** Same family, other version number: php8.3-cli -> php8.5-cli, libicu70 -> libicu78. Newest first. */
export function family(r, name, src) {
  const mine = tokens(name); if (!mine.length || !src || /^(lib)?python2/.test(name)) return []; // Python 3 is no newer Python 2
  const hits = (r.byShape.get(shape(name)) || []).filter((n) => {
    if (n === name) return false; const p = r.map.get(n), t = tokens(n), diff = t.map((x, i) => i).filter((i) => t[i] !== mine[i]); if (/transitional|dummy/i.test(p.d || '')) return false;
    if (!diff.length) return p.s === src; if (p.s === src) return true;
    if (diff.length !== 1 || !/\d/.test(src)) return false; if (src.includes(mine[diff[0]])) return src.replace(mine[diff[0]], t[diff[0]]) === p.s;
    return shape(src) === shape(p.s) && tokens(p.s).includes(t[diff[0]]); // the last libapache2-mod-php7.4 was a stand-in from the source php8.1
  });
  const key = (n) => tokens(n).findIndex((x, i) => x !== mine[i]), major = (n) => tokens(n)[Math.max(0, key(n))]?.split('.')[0], near = hits.filter((n) => mine[Math.max(0, key(n))].includes('.') && major(n) === mine[Math.max(0, key(n))].split('.')[0]);
  const early = (n) => /~\d*(ea|rc|beta|alpha|a\d|b\d)/.test(r.map.get(n).v); // test versions go last
  return (near.length ? near : hits).sort((a, b) => early(a) - early(b) || cmpNum(a, b));
  function cmpNum(a, b) { const i = Math.max(0, key(a)), j = Math.max(0, key(b)); return newer(tokens(b)[j] || '0', tokens(a)[i] || '0') || a.length - b.length; }
}
/** The name without its version, when that really leads to today's version: php-cli depends on php8.5-cli */
export function plain(r, name, fam) {
  const tries = new Set([name.replace(/-?\d+(\.\d+)*(?=-|$)/, ''), name.replace(/(\d)\.\d+(?=-|$)/, '$1')]);
  for (const n of tries) if (n !== name && r.map.has(n) && r.map.get(n).de?.some((d) => fam.includes(d))) return n;
  return null;
}

/** mariadb-server-10.6 (source mariadb-10.6) -> mariadb-server (source mariadb): the version left the name */
export function bare(r, name, src) {
  const n = name.replace(/-?\d+(\.\d+)+$/, ''); if (n === name || !src) return null; const s = r.map.get(n)?.s;
  return s && s !== src && (src.replace(/-?\d+(\.\d+)+$/, '') === s || (/\d/.test(src) && shape(src) === shape(s))) ? n : null; // or mysql-server-5.7 -> mysql-server (source mysql-8.4)
}

/** A library that programs were built against: another version of it is no help to them. */
export const runtime = (n) => /^lib/.test(n) && !/^lib(apache2-mod|js)-|-(dev|tools|bin|utils|jdk|java|perl)$/.test(n);
/** The names to type for a successor, or null where the lists prove no single one. */
export const typed = (n, s) => (!s || ['choice', 'several'].includes(s.kind) || (s.kind === 'family' && runtime(n)) ? null : s.kind === 'family' ? [s.plain || s.to[0]] : s.to);
/** libxml2 -> libxml2-16, iproute -> iproute2: same source, the name only gained a number */
export function grown(r, name, src) {
  const l = (r.bySource.get(src) || []).filter((n) => n !== name && n.startsWith(name) && /^-?\d+(\.\d+)*(t64)?$/.test(n.slice(name.length)) && !/transitional|dummy/i.test(r.map.get(n).d || '')); return l.length === 1 ? l : [];
}

const words = (n) => n.split(/[-.+]/).map((w) => w.replace(/\d+|t64$/g, '')).filter((w) => w.length > 2);
const akin = (a, b) => { const l = words(b); return words(a).some((w) => l.includes(w)); };
/** What apt itself says to `apt install name` on this release. */
export function answer(r, name) {
  if (r.map.has(name)) return { is: 'here', v: r.map.get(name).v, c: r.map.get(name).c };
  const prov = r.prov.get(name) || [];
  if (prov.length === 1) return { is: 'other', by: prov };
  if (prov.length) return { is: 'choice', by: prov };
  return { is: r.refs.has(name) ? 'known' : 'unknown' }; // "has no installation candidate" or "Unable to locate package"
}
const HELPERS = new Set(['lsb-base', 'debconf', 'debconf-2.0', 'adduser', 'init-system-helpers', 'dpkg', 'debianutils', 'ucf', 'perl', 'cdebconf']); // needed by a stand-in's own scripts, not what it stood for
/** Best supported successor on this release: {kind, to: [names], plain?}. last = {v, s, t, tIn}: last version, source, what it was a stand-in for. */
export function successor(r, name, last) {
  const live = (l) => (l || []).filter((n) => n !== name && r.map.has(n)), prov = r.prov.get(name) || [];
  if (prov.length === 1) return { kind: 'provides', to: prov };
  const meant = (last.t || []).filter((n) => !HELPERS.has(n)), t = live(meant); if (t.length && t.length === meant.length) return { kind: 'standin', to: t };
  if (r.map.get(`${name}t64`)) return { kind: 't64', to: [`${name}t64`] };
  const stem = last.t && name.replace(/\d+$/, ''), b = stem && stem !== name && r.map.get(stem)?.s === last.s ? stem : bare(r, name, last.s); if (b) return { kind: 'bare', to: [b] };
  const full = (r.repl.get(name) || []).filter(([n, op, v]) => { const p = r.map.get(n); return op ? /^<</.test(op) || op === '<=' ? last.v && cmp(last.v, v) < 0 : false : p.s === last.s || p.x.includes(name) || p.pr?.some((x) => x[0] === name); }).map((x) => x[0]);
  // From another source the claim alone is not enough: manpages replaces a file of initscripts, and an init system replaces every other one.
  const own = full.filter((n) => r.map.get(n).s === last.s), many = own.length ? own : full.filter((n) => akin(name, n) || (last.d && last.d === r.map.get(n).d));
  const same = family(r, name, last.s), fam = same.length ? same : grown(r, name, last.s), better = fam.filter((n) => many.includes(n) || prov.includes(n));
  if (better.length) return { kind: 'replaces', to: better.slice(0, 1) };
  if (many.length && many.length <= 3 && !(fam.length && runtime(name))) return { kind: 'replaces', to: many };
  if (prov.length) { const one = prov.filter((n) => r.map.get(n).s === last.s); return one.length === 1 ? { kind: 'provides', to: one } : { kind: 'choice', to: prov.slice(0, 6) }; }
  if (fam.length) { const p = plain(r, name, fam), d = p && fam.find((n) => r.map.get(p).de.includes(n)); return { kind: 'family', to: (d ? [d, ...fam.filter((n) => n !== d)] : fam).slice(0, 3), ...(p ? { plain: p } : {}) }; } // the release's own default first
  // Last resort: a release that has ended had a package that stood in for it, and that package is still around.
  const p = r.past?.[name]; if (p && live(p[1]).length === p[1].length) return { kind: 'past', to: p[1], was: p[0], in: p[2] };
  return null;
}
/** Before a release is put away: which single package provided or fully replaced which name in it. Newer releases overwrite older ones. */
export function remember(past, code, r, known) {
  const real = (x) => !/transitional|dummy|\bsnap\b/i.test(r.map.get(x).d || ''); // maas in 20.04 was only a pointer to a snap
  for (const n of known) { const prov = (r.prov.get(n) || []).filter(real); if (prov.length === 1) { past[n] = ['provides', prov, code]; continue; }
    const s = !prov.length && !r.map.has(n) && (r.repl.get(n) || []).filter(([x, op]) => !op && akin(n, x) && r.map.get(x).x.includes(n)).map((e) => e[0]); if (s && s.length === 1) past[n] = ['replaces', s, code]; }
}

const tidy = (s) => String(s || '').replace(/\S+@\S*/g, '(address)').replace(/\s+/g, ' ').trim().slice(0, 300);
/** Debian's diary of removals -> newest entry per wanted name: Map name -> {day, why, bug, whole}. whole: the source itself went. */
export function removals(text, wanted) {
  const out = new Map();
  for (const block of text.split(/\n\n+/)) {
    const day = block.match(/^Date: (.+)$/m)?.[1], why = block.match(/^Reason: (.+)$/m)?.[1], where = block.match(/^Suite: (.+)$/m)?.[1]; if (!day || !why || !/unstable/.test(where || 'unstable')) continue;
    const e = { day: new Date(day).toISOString().slice(0, 10), why: tidy(why), bug: block.match(/^Bug: (\d+)/m)?.[1] || null };
    let part = ''; for (const l of block.split('\n')) {
      if (l[0] !== ' ') { part = l.split(':')[0]; continue; } const m = l.trim().match(/^([^\s_]+)_(\S+)(?:\s+\[(.*)\])?/); if (!m || !wanted.has(m[1])) continue;
      if (part === 'Binaries' && m[3] && !/\b(all|amd64)\b/.test(m[3])) continue; if (part !== 'Sources' && part !== 'Binaries') continue;
      const o = out.get(m[1]); if (!o || o.day <= e.day) out.set(m[1], { ...e, whole: part === 'Sources' || (o?.day === e.day && o.whole) });
    }
  }
  return out;
}
/** Launchpad's publishing history -> why Ubuntu deleted the source from a release, newest first */
export const deleted = (entries) => entries.filter((e) => e.status === 'Deleted' && e.pocket === 'Release' && e.removal_comment && !/^\s*moved? to/i.test(e.removal_comment))
  .map((e) => ({ day: (e.date_superseded || e.date_removed || '').slice(0, 10), code: e.distro_series_link.split('/').pop(), why: tidy(e.removal_comment) })).filter((e) => e.day).sort((a, b) => (a.day < b.day ? 1 : -1)).slice(0, 3);
