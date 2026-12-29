// Which releases exist, and what is in their package lists. Finds new releases by itself (Debian keeps a dated table of all of them).
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { gzipSync, gunzipSync } from 'node:zlib';
import { bytes } from './repos.mjs';
import { cmp, stanzas, rel, release, unpack } from './deb.mjs';

const TABLES = 'https://debian.pages.debian.net/distro-info-data/';
/** distro-info tables -> [{code, os, version, date, eol, lts, dev}], oldest first, Ubuntu before Debian */
export function releases(ubuntuCsv, debianCsv, today) {
  const rows = (t) => { const [h, ...l] = t.trim().split('\n').map((x) => x.split(',')); return l.map((r) => Object.fromEntries(h.map((k, i) => [k, r[i] || '']))); };
  const u = rows(ubuntuCsv).filter((r) => r.created <= today && r.release >= '2014-04').map((r) => ({ code: r.series, os: 'ubuntu', name: r.codename, version: r.version.replace(/ LTS$/, ''), date: r.release, eol: r.eol, lts: / LTS$/.test(r.version), dev: r.release > today }));
  const d = rows(debianCsv).filter((r) => r.created <= today && !['rc-buggy', 'experimental'].includes(r.series) && (!r.release || r.release >= '2017')).map((r) => ({ code: r.series, os: 'debian', name: r.codename, version: r.version || 'sid', date: r.release, eol: r['eol-lts'] || r.eol, lts: false, dev: !r.release || r.release > today }));
  return [...u, ...d];
}
export async function findReleases(today, keep) {
  const got = await Promise.all(['ubuntu.csv', 'debian.csv'].map(async (f) => {
    const t = await bytes(TABLES + f).then((b) => b?.toString(), () => null), ok = t && /^version,codename,series,created,release,eol/.test(t) && t.split('\n').length > 15;
    if (ok) writeFileSync(`${keep}/${f}`, t); else console.log(`::warning::${f}: using the copy from last time`);
    return ok ? t : readFileSync(`${keep}/${f}`, 'utf8');
  }));
  return releases(...got, today);
}

const skip = /^linux-.*\d+\.\d+\.\d+-\d+|-dbgsym$/; // every kernel build is a package name of its own
const flat = (s) => (s ? rel(s) : undefined);
/** One package list as text -> added to `into`: Map name -> {v, s, c, sec, d, de, pr, re, x}; newest version wins */
export function add(into, refs, text, comp, late = false) { // late: backports are searched by apt, but never win over the release's own version
  stanzas(text, (p) => {
    for (const k of ['Depends', 'Pre-Depends', 'Recommends', 'Suggests', 'Enhances', 'Conflicts', 'Breaks', 'Replaces']) if (p[k]) for (const [n] of rel(p[k])) refs.add(n);
    if (skip.test(p.Package) || !/^[a-z0-9][a-z0-9+.-]+$/i.test(p.Package || '')) return; const o = into.get(p.Package); if (o && (late || cmp(o.v, p.Version) >= 0)) return;
    into.set(p.Package, { v: p.Version, s: (p.Source || p.Package).split(' ')[0], c: late ? 'backports' : comp, sec: p.Section?.split('/').pop(), d: p.Description, de: flat(p.Depends)?.map((x) => x[0]), pr: flat(p.Provides), re: flat(p.Replaces), x: [...(flat(p.Conflicts) || []), ...(flat(p.Breaks) || [])].map((x) => x[0]) });
  }, WANT);
}
const WANT = new Set(['Package', 'Version', 'Source', 'Section', 'Provides', 'Replaces', 'Breaks', 'Conflicts', 'Depends', 'Pre-Depends', 'Recommends', 'Suggests', 'Enhances', 'Description']);

const places = (r) => (r.os === 'ubuntu'
  ? { roots: ['https://archive.ubuntu.com/ubuntu', 'https://old-releases.ubuntu.com/ubuntu'], suites: [r.code, `${r.code}-updates`], late: `${r.code}-backports`, comps: ['main', 'restricted', 'universe', 'multiverse'] }
  : { roots: ['https://deb.debian.org/debian', 'https://archive.debian.org/debian'], suites: r.dev ? [r.code] : [r.code, `${r.code}-updates`], comps: ['main', 'contrib', 'non-free', 'non-free-firmware'], security: r.dev ? null : 'https://security.debian.org/debian-security' });
async function suite(root, name, comps, must, get) {
  const rf = await get(`${root}/dists/${name}/InRelease`) || await get(`${root}/dists/${name}/Release`); if (!rf) return null;
  const { files, head } = release(rf.toString());
  return { date: head.Date, parts: await Promise.all(comps.map(async (c) => {
    for (const x of ['.xz', '.gz', '.bz2']) {
      const path = `${c}/binary-amd64/Packages${x}`, want = files[path]; if (!want) continue;
      const [algo, [sum, size]] = want.SHA256 ? ['sha256', want.SHA256] : ['sha512', want.SHA512];
      for (let i = 0; i < 3; i++) { const b = await get(`${root}/dists/${name}/${path}`, { timeout: 240000 }); if (b && b.length === size && createHash(algo).update(b).digest('hex') === sum) return [c, unpack(b, path)]; await new Promise((s) => setTimeout(s, get.wait ?? 4000)); }
      throw new Error(`${name}/${path}: does not match its checksum`); // the archive was just being updated; tomorrow is another day
    }
    if (must && c === 'main') throw new Error(`${name}: no list for ${c}`); return null;
  })) };
}
/** Everything one release offers for amd64. Throws rather than return half a list. */
export async function load(r, get = bytes) {
  const { roots, suites, late, comps, security } = places(r), map = new Map(), refs = new Set(); let date = null;
  for (const root of roots) {
    const first = await suite(root, suites[0], comps, true, get); if (!first) continue;
    const rest = await Promise.all([...suites.slice(1).map((s) => suite(root, s, comps, false, get)), security && suite(security, `${r.code}-security`, comps, false, get)]);
    for (const s of [first, ...rest]) if (s) { date = s.date && (!date || Date.parse(s.date) > Date.parse(date)) ? s.date : date; for (const p of s.parts) if (p) add(map, refs, p[1], p[0]); }
    const l = late && await suite(root, late, comps, false, get); if (l) for (const p of l.parts) if (p) add(map, refs, p[1], p[0], true);
    if (map.size < 20000) throw new Error(`${r.code}: only ${map.size} packages`);
    return { map, refs, date: date && new Date(date).toISOString().slice(0, 10) };
  }
  return null;
}

/** Releases whose lists never change any more, in one small file. Per name: presence as a base 36 number (one bit per release), then for Ubuntu
 *  and for Debian the last version, its source, and what it was a stand-in for (written only where it differs from the column before). */
export const standIn = (p) => (/\b(transitional|dummy)\b/i.test(p.d || '') && p.de?.length && p.de.length <= 3 ? p.de : null);
export const bit = (m, i) => Math.floor(m / 2 ** i) % 2 === 1;
const pack = (n, x) => (x ? [x.v, x.s === n ? '' : x.s, x.t?.join(',') || ''].join('|').replace(/\|+$/, '') : ''), open = (n, t) => { if (!t) return null; const [v, s, w] = t.split('|'); return { v, s: s || n, t: w ? w.split(',') : null }; };
export function readHistory(file) {
  const [head, ...l] = gunzipSync(readFileSync(file)).toString().trimEnd().split('\n'), names = new Map();
  for (const x of l) { const [n, m, u, d] = x.split('\t'), ubuntu = open(n, u); names.set(n, { m: parseInt(m, 36), ubuntu, debian: d === '=' ? ubuntu : open(n, d) }); }
  return { codes: head.split(' '), names };
}
/** Adds a release that has ended. Call it in the order of release dates. */
export function freeze(history, { code, os }, map) {
  if (history.codes.includes(code)) return; const i = history.codes.push(code) - 1;
  for (const [n, p] of map) { let o = history.names.get(n); if (!o) history.names.set(n, o = { m: 0, ubuntu: null, debian: null }); o.m += 2 ** i; o[os] = { v: p.v, s: p.s, t: standIn(p) }; }
}
export function writeHistory(file, { codes, names }) {
  writeFileSync(file, gzipSync([codes.join(' '), ...[...names].sort((a, b) => (a[0] < b[0] ? -1 : 1)).map(([n, o]) => { const u = pack(n, o.ubuntu), d = pack(n, o.debian); return [n, o.m.toString(36), u, d && d === u ? '=' : d].join('\t').trimEnd(); })].join('\n') + '\n', { level: 9 }));
}
