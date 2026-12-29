// Reads every published version of the .gov list and keeps a log of what changed: data/log/<year>.tsv, one line per change.
//   day  @  number of addresses        a version of the list was published
//   day  +  address kind org sub city state      new on the list
//   day  -  address                    gone from the list
//   day  =  address kind org sub city state      entry changed;  ~ instead of = when so many changed at once that the registry reworded its list
import { execFileSync } from 'node:child_process';
import { readdirSync, readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';

export const KINDS = { X: 'Federal executive', L: 'Federal legislative', J: 'Federal judicial', S: 'State or territory', I: 'Interstate', C: 'City or town', O: 'County', T: 'Tribal', P: 'Special district', E: 'School district', U: 'Not stated' };
export const federal = (k) => 'XLJ'.includes(k);
export function kind(t) {
  const s = t.toLowerCase();
  if (s.startsWith('federal')) return s.includes('legis') ? 'L' : s.includes('judic') ? 'J' : 'X';
  if (s.startsWith('city')) return 'C'; if (s.startsWith('county')) return 'O'; if (s.startsWith('school')) return 'E';
  if (s.startsWith('interstate')) return 'I'; if (s.startsWith('tribal') || s.startsWith('native')) return 'T';
  if (s.startsWith('state')) return 'S'; if (s.startsWith('special') || s.startsWith('independent')) return 'P';
  return 'U'; // a kind the registry invents tomorrow must not stop the site
}
export function csvLine(l) {
  const o = []; let c = '', q = false;
  for (let i = 0; i < l.length; i++) { const x = l[i];
    if (q) { if (x === '"') { if (l[i + 1] === '"') { c += '"'; i++; } else q = false; } else c += x; } else if (x === '"') q = true; else if (x === ',') { o.push(c); c = ''; } else c += x; }
  o.push(c); return o.map((s) => s.replace(/\s+/g, ' ').trim());
}
const blank = (s) => (/^(non-federal agency|none|n\/a|\(blank\))$/i.test(s) ? '' : s);
/** One version of the list as Map(address => [kind, org, sub, city, state]). The security contact in the last column is never read. */
export function parse(text, cache = new Map()) {
  const lines = text.replace(/^\ufeff/, '').split(/\r?\n/), head = csvLine(lines[0]).map((s) => s.toLowerCase()), out = new Map();
  if (head[0] !== 'domain name' || head[1] !== 'domain type') return null; // e.g. the notice that the file has moved
  const at = (n) => head.indexOf(n), modern = at('suborganization name') > 0, agency = at('agency'), org = head.findIndex((x) => x.startsWith('organization')), sub = at('suborganization name'), city = at('city'), state = at('state');
  for (const l of lines.slice(1)) {
    if (!l.trim()) continue;
    let e = cache.get(l);
    if (!e) {
      const r = csvLine(l), name = r[0].toLowerCase(); if (!name.endsWith('.gov')) continue;
      const k = kind(r[1]), v = (i) => (i >= 0 ? blank(r[i] || '') : '');
      const o = modern ? [v(org), v(sub)] : federal(k) ? [v(agency), v(org)] : [v(org) || v(agency), ''];
      e = [name, [k, o[0], o[1] === o[0] ? '' : o[1], v(city), v(state)]]; cache.set(l, e);
    }
    out.set(e[0], e[1]);
  }
  return out;
}
const key = (a) => a.join('|').toLowerCase().replace(/&/g, 'and').replace(/[^a-z0-9|]+/g, '');
/** Log lines that lead from one version to the next. */
export function diff(day, before, after, reworded = 100) {
  const add = [], gone = [], chg = [];
  for (const [n, a] of after) { const b = before.get(n); if (!b) add.push([day, '+', n, ...a]); else if (a !== b) { if (a[0] === 'U') a[0] = b[0]; if (key(a) !== key(b)) chg.push([day, '=', n, ...a]); else after.set(n, b); } }
  for (const n of before.keys()) if (!after.has(n)) gone.push([day, '-', n]);
  if (chg.length > reworded) for (const c of chg) c[1] = '~';
  return [[day, '@', after.size], ...add, ...gone, ...chg];
}
/** How many entries lost what was known about their owner. */
export const blanked = (before, now) => { let n = 0; for (const [d, a] of now) { const b = before.get(d); if (b && a !== b && b.some((x, i) => i && x && !a[i]) && !a.some((x, i) => i && x && !b[i])) n++; } return n; };
/** A version is broken when it suddenly lacks a twentieth of the addresses or the details of more than 100, unless the four versions after it say the same. */
export function broken(before, now, later) {
  const bad = (v) => !v || v.size < before.size * 0.95 || blanked(before, v) > 100;
  return before.size > 0 && bad(now) && !(later.length >= 4 && later.slice(0, 4).every(bad));
}

export const LOG = new URL('./data/log/', import.meta.url).pathname;
export const readLog = (dir = LOG) => (existsSync(dir) ? readdirSync(dir).filter((f) => f.endsWith('.tsv')).sort().flatMap((f) => readFileSync(dir + f, 'utf8').split('\n').filter(Boolean).map((l) => l.split('\t'))) : []);
/** Current state of the list from the log. */
export function state(log) {
  const m = new Map(); let day = null;
  for (const [d, op, n, ...a] of log) { day = d; if (op === '-') m.delete(n); else if (op !== '@') m.set(n, a); }
  return { list: m, day };
}
export function append(lines, dir = LOG) {
  mkdirSync(dir, { recursive: true }); const by = new Map(); for (const l of lines) { const y = l[0].slice(0, 4); if (!by.has(y)) by.set(y, []); by.get(y).push(l); }
  for (const [y, ls] of by) { const f = `${dir}${y}.tsv`; writeFileSync(f, (existsSync(f) ? readFileSync(f, 'utf8') : '') + ls.map((l) => l.join('\t')).join('\n') + '\n'); }
}
/** All versions after `since` as [{day, id}], the last one of each day, oldest first. `repo` is a clone of cisagov/dotgov-data. */
export function versions(repo, since = '') {
  const git = (...a) => execFileSync('git', a, { cwd: repo, maxBuffer: 1e9 }).toString(), by = new Map();
  if (!since) { // the lists of 2014 to 2016 were separate files with the date in their name, later deleted
    let c = ''; for (const l of git('log', '--name-only', '--diff-filter=A', '--format=%H', '--', 'dotgov-domains/').split('\n')) { const m = l.match(/(\d{4}-\d\d-\d\d)-full\.csv$/); if (/^[0-9a-f]{40}$/.test(l)) c = l; else if (m) by.set(m[1], [`${m[1]}T00:00:00Z`, `${c}:${l}`]); }
  }
  for (const p of ['dotgov-domains/current-full.csv', 'current-full.csv'])
    for (const l of git('log', '--format=%H %cI', ...(since ? [`--since=${since}T00:00:00Z`] : []), '--', p).split('\n').filter(Boolean)) {
      const [c, t] = l.split(' '), iso = new Date(t).toISOString(), d = iso.slice(0, 10); if (d > since && (!by.has(d) || by.get(d)[0] < iso)) by.set(d, [iso, `${c}:${p}`]); }
  return [...by].sort(([a], [b]) => (a < b ? -1 : 1)).map(([day, [, id]]) => ({ day, id }));
}
/** The texts of some versions at once; null where one is missing. */
export function blobs(repo, ids) {
  const buf = execFileSync('git', ['cat-file', '--batch'], { cwd: repo, maxBuffer: 1e9, input: ids.join('\n') + '\n' }), out = []; let p = 0;
  for (const _ of ids) { const e = buf.indexOf(10, p), h = buf.toString('utf8', p, e), n = Number(h.split(' ')[2]); if (/ missing$/.test(h)) { out.push(null); p = e + 1; } else { out.push(buf.toString('utf8', e + 1, e + 1 + n)); p = e + n + 2; } }
  return out;
}
/** Brings the log up to date. Returns what it did. */
export function update(repo, dir = LOG) {
  const { list, day } = state(readLog(dir)), cache = new Map(), todo = versions(repo, day || ''), out = [], skipped = []; let before = list;
  for (let at = 0; at < todo.length; at += 80) {
    const part = todo.slice(at, at + 84), read = blobs(repo, part.map((v) => v.id)).map((t) => t && parse(t, cache)); // four more than are used, to look ahead
    for (let i = 0; i < Math.min(80, part.length); i++) {
      const now = read[i]; if (!now || broken(before, now, read.slice(i + 1, i + 5))) { skipped.push(part[i].day); continue; }
      for (const l of diff(part[i].day, before, now)) out.push(l); before = now;
    }
  }
  append(out, dir); return { versions: todo.length, newest: todo.at(-1)?.day || day, skipped, lines: out.length, addresses: before.size };
}
