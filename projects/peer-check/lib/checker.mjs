// Reads a package.json or an npm error message and says which packages stand in the way. Runs in the visitor's browser and in the access for assistants.
// data = check.json: {day, partners: {id: {label, names, majors: [{m, first, last, all}]}}, p: {name: {v, tops, runs, gone?, ahead?}}}
import { verdict, allows, ok, pick, asksAt, major } from './model.mjs';
import { minVersion, Range } from '../vendor/semver.mjs';
const own = (o, k) => (o && Object.hasOwn(o, k) ? o[k] : undefined);
const partnerOf = (data, name) => Object.entries(data.partners).find(([, p]) => p.names.includes(name))?.[0];

/** {kind: 'json', deps: [[name, range]]} | {kind: 'error', found, asks} | {kind: 'bad', why} */
export function read(text) {
  const s = String(text).trim(); if (!s) return { kind: 'bad', why: 'Nothing to check yet.' }; if (s.length > 2e6) return { kind: 'bad', why: 'That is too long to be a package.json.' };
  if (/ERESOLVE|\bpeer(?:Optional)? \S+@"|Unsupported engine|EBADENGINE/.test(s)) {
    const asks = [], seen = new Set(), add = (a) => { const k = a.join('|'); if (!seen.has(k)) { seen.add(k); asks.push(a); } };
    for (const m of s.matchAll(/\bpeer(?:Optional)? (@?[\w./~-]+)@"([^"\n]{1,200})" from (@?[\w./~-]+)@([\w.+-]+)/g)) add([m[3], m[4], m[1], m[2]]);
    for (const m of s.matchAll(/package: '(@?[\w./~-]+)@([\w.+-]+)'[\s\S]{0,80}?node: '([^'\n]{1,200})'/g)) add([m[1], m[2], 'node', m[3]]);
    const found = [...s.matchAll(/Found: (@?[\w./~-]+)@([\w.+-]+)/g)].map((m) => [m[1], m[2]]), cur = s.match(/current: \{ node: 'v?([\w.+-]+)'/); if (cur) found.push(['node', cur[1]]);
    return asks.length ? { kind: 'error', found, asks } : { kind: 'bad', why: 'This looks like an npm error, but the line with "peer ... from ..." is missing. Paste the whole message.' };
  }
  let j; try { j = JSON.parse(s.replace(/^\ufeff/, '')); } catch { return { kind: 'bad', why: 'This is neither a package.json nor an npm error message we can read.' }; }
  if (!j || typeof j !== 'object' || Array.isArray(j)) return { kind: 'bad', why: 'This is not a package.json.' };
  const deps = new Map(); for (const k of ['peerDependencies', 'optionalDependencies', 'devDependencies', 'dependencies']) for (const [n, r] of Object.entries(j[k] && typeof j[k] === 'object' ? j[k] : {})) if (typeof r === 'string') deps.set(n, r);
  const node = typeof j.engines?.node === 'string' ? j.engines.node : null;
  return deps.size ? { kind: 'json', deps: [...deps], node } : { kind: 'bad', why: 'This package.json lists no dependencies.' };
}
/** Which partners does the project use, and at which major? {id: major or null} */
export function present(input, data) {
  const o = {}; for (const [n, r] of input.deps || []) { const id = partnerOf(data, n); if (!id || o[id] != null) continue; let m = null; try { m = minVersion(r)?.major ?? null; } catch { /* a link, a tag or a workspace */ } o[id] = m; } return o;
}
/** One package against one partner major. range = what the project asks for, if known. */
export function one(data, name, range, id, m) {
  const pkg = own(data.p, name), maj = data.partners[id]?.majors.find((x) => x.m === m); if (!pkg || !maj || !pkg.runs[id]) return null;
  const v = verdict(pkg, id, maj); if (v.state === 'silent') return null;
  let have = null; if (range) { try { new Range(range); have = pick(pkg, range); } catch { /* not a version range */ } }
  const at = have && have !== pkg.v ? asksAt(pkg, id, have) : null, now = at ? (at[2] === null ? 'silent' : allows(at[2], maj).s) : have ? v.state : null;
  const out = { package: name, partner: id, major: m, newest: pkg.v, asks: v.range, state: v.state, optional: v.how === 'o' };
  if (pkg.gone) out.deprecated = pkg.gone; if (v.since) out.since = v.always ? null : v.since; if (v.full) out.currentSince = v.full; if (v.last) out.last = v.last[0]; if (v.ahead) out.prerelease = v.ahead[1]; if (v.to) out.upTo = v.to; if (v.from) out.needs = v.from; if (v.older) out.olderLines = v.older.map((x) => x[0]);
  if (range) out.wanted = range; if (have) { out.have = have; out.haveState = now; }
  out.level = !ok(v.state) ? 'stop' : now && !ok(now) && now !== 'silent' ? 'raise' : (now || v.state) === 'open' ? 'open' : 'fine';
  if (out.level === 'raise') { const line = (v.older || []).find(([a]) => { try { return new Range(range).test(a) || major(a) === major(have); } catch { return false; } }); out.to = line ? line[0] : v.full?.[0] || v.instead || (v.low || v.since)[0]; }
  return out;
}
/** target: {react: 19, next: 16}. Returns {results, unknown, quiet}. */
export function judge(input, target, data) {
  const results = [], unknown = [], quiet = [];
  for (const [n, r] of input.deps) {
    const pkg = own(data.p, n); if (!pkg) { if (!partnerOf(data, n)) unknown.push(n); continue; }
    const id0 = partnerOf(data, n); if (id0 && target[id0] != null) { // a partner itself, going to its target version: judge that version
      const maj = data.partners[id0].majors.find((x) => x.m === target[id0]); const l = Object.entries(target).filter(([id]) => id !== id0 && pkg.runs[id]).map(([id, m]) => { const a = maj && asksAt(pkg, id, maj.last), g = data.partners[id].majors.find((x) => x.m === m); if (!a?.[2] || !g) return null; const s = allows(a[2], g); return { package: n, partner: id, major: m, newest: maj.last, asks: a[2], state: s.s, level: ok(s.s) ? (s.s === 'open' ? 'open' : 'fine') : 'stop', itself: true }; }).filter(Boolean); results.push(...l); continue; }
    let any = false; for (const [id, m] of Object.entries(target)) { const x = one(data, n, r, id, m); if (x) { any = true; results.push(x); } } if (!any) quiet.push(n);
  }
  const rank = { stop: 0, raise: 1, open: 2, fine: 3 }; results.sort((a, b) => rank[a.level] - rank[b.level] || (a.package < b.package ? -1 : a.package > b.package ? 1 : 0));
  return { results, unknown, quiet };
}
/** An error message: what does each complaining package say today? */
export function explain(input, data) {
  return input.asks.map(([n, ver, peer, range]) => { const id = peer === 'node' ? 'node' : partnerOf(data, peer), f = input.found.find(([x]) => x === peer), m = f ? major(f[1]) : id ? data.partners[id].majors.at(-1).m : null; return { package: n, version: ver, peer, range, found: f?.[1] || null, partner: id || null, major: m, now: id ? one(data, n, null, id, m) : null, followed: !!own(data.p, n) }; });
}
