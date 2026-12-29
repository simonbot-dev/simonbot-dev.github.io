// What a package's own metadata says about its partners. Pure functions: used by the nightly fetch, the build, the checker in the visitor's
// browser and the access for assistants. Nothing here guesses: "says nothing" stays "says nothing".
import { satisfies, compare, valid, Range, minVersion, prerelease } from '../vendor/semver.mjs';
import { PARTNERS } from './partners.mjs';

export const major = (v) => Number(v.split('.')[0]);
const plain = (s, n) => String(s ?? '').replace(/[\u0000-\u001f\u007f\u200b-\u200f\u202a-\u202e\u2060-\u2069\ufeff]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, n);

/** How many versions extract() would look at. Works on the short document too, so it tells whether something was added. */
export const stable = (doc) => { const latest = doc['dist-tags'].latest; return Object.keys(doc.versions).filter((v) => valid(v) && (v === latest || (!prerelease(v) && compare(v, latest) <= 0))).length; };
/** The full registry document of a package, reduced to what we keep: when did the range for a partner change, along the version numbers. */
export function extract(doc) {
  const latest = doc['dist-tags']?.latest, all = doc.versions || {}, newest = all[latest]; if (!newest || !valid(latest)) return null;
  const day = (v) => String(doc.time?.[v] || '').slice(0, 10), pre = !!prerelease(latest);
  // Stable versions up to the one npm installs, in the order of their numbers.
  const gone = !!newest.deprecated, bad = (v) => !gone && !!all[v].deprecated, list = Object.keys(all).filter((v) => valid(v) && day(v) && (v === latest || (!prerelease(v) && compare(v, latest) <= 0))).sort(compare);
  const asks = (m) => { const o = {}; for (const p of PARTNERS) if (!p.names.includes(doc.name)) for (const name of p.names) { // [range, how]; how: '' peer, 'o' optional peer, 'd' ordinary dependency
    const peer = m.peerDependencies?.[name], own = m.dependencies?.[name]; if (typeof peer !== 'string' && typeof own !== 'string') continue;
    if ((peer ?? own) === m.version) break; /* a part of the partner itself, released with it */ o[p.id] = typeof peer === 'string' ? [plain(peer, 200) || '*', m.peerDependenciesMeta?.[name]?.optional === true ? 'o' : ''] : [plain(own, 200) || '*', 'd']; break; }
    const e = typeof m.engines === 'string' ? null : m.engines?.node; if (typeof e === 'string' && e.trim()) o.node = [plain(e, 200), '']; return o; };
  // runs[partner] = one entry each time something changes along the version numbers:
  // [first version, its day, range or null, how, last version before (rather one that is not withdrawn), its day, {e: [version, day] when a higher number of this run came out earlier, g: first version not withdrawn}]
  const runs = {}, open = {}, none = [null, ''];
  const close = (id) => { const { r, m } = open[id], e = m.reduce((x, v) => (day(v) < day(x) ? v : x), m[0]), x = {}; if (e !== m[0]) x.e = [e, day(e)]; if (bad(e)) { const g = m.find((v) => !bad(v) && compare(v, e) > 0); if (g) x.g = g; } if (Object.keys(x).length) { while (r.length < 6) r.push(null); r.push(x); } };
  list.forEach((v, i) => { const a = asks(all[v]); for (const id of new Set([...Object.keys(a), ...Object.keys(open)])) { const now = a[id] || none, k = now.join('|');
    if (!open[id]) { if (i) { const r = [list[0], day(list[0]), ...none]; runs[id] = [r]; open[id] = { r, k: none.join('|'), m: list.slice(0, i) }; } else runs[id] = []; }
    if (open[id]?.k === k) { open[id].m.push(v); continue; }
    let before = []; if (open[id]) { close(id); const m = open[id].m, b = m.findLast((x) => !bad(x)) || m.at(-1); before = [b, day(b)]; }
    const r = [v, day(v), ...now, ...before]; runs[id].push(r); open[id] = { r, k, m: [v] }; } });
  for (const id of Object.keys(open)) close(id);
  const tops = new Map(); for (const v of list) { const k = major(v) || v.split('.').slice(0, 2).join('.'), old = tops.get(k); if (!old || !bad(v) || bad(old[0])) tops.set(k, [v, day(v)]); }
  const ahead = []; for (const tag of ['next', 'beta', 'rc', 'alpha', 'canary', 'preview']) { const v = doc['dist-tags'][tag]; if (v && all[v] && valid(v) && prerelease(v) && compare(v, latest) > 0 && !/^0\.0\.0-/.test(v)) ahead.push([tag, v, day(v), asks(all[v])]); }
  const kw = Array.isArray(doc.keywords) ? doc.keywords : [];
  return { n: doc.name, v: latest, d: day(latest), born: day(list[0]), count: list.length, ...(pre ? { pre: 1 } : {}), ...(gone ? { gone: plain(newest.deprecated === true ? '' : newest.deprecated, 300) || 'deprecated' } : {}),
    kw: [...new Set(kw.filter((k) => typeof k === 'string').map((k) => plain(k.toLowerCase(), 30)))].filter(Boolean).slice(0, 12),
    tops: [...tops.values()], runs, ...(ahead.length ? { ahead } : {}),
    deps: Object.fromEntries(Object.entries(newest.dependencies || {}).filter(([, r]) => typeof r === 'string').map(([k, r]) => [k, plain(r, 60)])) };
}

/** A partner's stable versions by major: {id, majors: [{m, first, day, last, all}]}. */
export function lineage(doc, keep = 0) {
  const by = new Map(); for (const v of Object.keys(doc.versions || {}).filter((x) => valid(x) && !prerelease(x) && doc.time?.[x]).sort(compare)) { const m = major(v); if (m < keep) continue; if (!by.has(m)) by.set(m, []); by.get(m).push(v); }
  const cap = major(doc['dist-tags'].latest); // a stray version above the official newest one is no release
  return [...by].filter(([m]) => m <= cap).map(([m, all]) => ({ m, first: all[0], day: doc.time[all.find((v) => /\.0\.0$/.test(v)) || all[0]].slice(0, 10), last: all.at(-1), all }));
}

const cache = new Map();
/** Does a range allow a major? 'yes' = written for it (names it or has an upper end behind it), 'open' = no upper end, so it allows whatever comes,
 *  'part' = only versions other than the newest of that major, 'no', or 'odd' when the range can't be read. */
export function allows(range, maj) {
  const k = `${range}|${maj.m}|${maj.last}`; if (cache.has(k)) return cache.get(k);
  const r = decide(range, maj); if (cache.size > 2e5) cache.clear(); cache.set(k, r); return r;
}
function decide(range, maj) {
  let r; try { r = new Range(range); } catch { return { s: 'odd' }; }
  const fits = maj.all.filter((v) => r.test(v)); if (!fits.length) return { s: 'no' };
  const span = { from: fits[0] === maj.all[0] ? null : fits[0], to: fits.at(-1) === maj.last ? null : fits.at(-1) };
  if (span.to) return { s: 'part', ...span };
  const hits = r.set.filter((set) => set.every((c) => c.test(maj.last)));
  const named = hits.some((set) => set.some((c) => c.operator === '<' || c.operator === '<=' || c.operator === '') && !set.every((c) => c.value === '') || set.some((c) => c.semver?.major === maj.m));
  return { s: named ? 'yes' : 'open', ...(span.from ? { from: span.from } : {}) };
}
export const ok = (s) => s === 'yes' || s === 'open';

/** Everything a page says about one package and one major of a partner. null when no version ever mentioned the partner. */
export function verdict(pkg, id, maj) {
  const runs = pkg.runs[id]; if (!runs) return null;
  const st = runs.map((r) => (r[2] === null ? { s: 'silent' } : allows(r[2], maj))), n = runs.length - 1, now = st[n], cur = runs[n];
  const o = { state: now.s, from: now.from, to: now.to, range: cur[2], how: cur[3] };
  const meant = (s, d) => s === 'yes' || (s === 'open' && d >= maj.day);
  const edge = (test) => { let i = n; while (i > 0 && test(st[i - 1].s)) i--; return i; };
  if (ok(now.s)) { const i = edge(ok), first = (k) => { let x = null; for (const r of runs.slice(k)) { const [v, d] = r[6]?.e || r; if (!x || d < x[1]) x = [v, d, r[6]?.g]; } return x; }; // the first one in time; a fix to an older line can have a lower number and a later day
    const f = first(i); o.since = f.slice(0, 2); if (f[2]) o.instead = f[2]; if (compare(runs[i][0], f[0]) < 0) o.low = [runs[i][0], runs[i][1]]; o.always = i === 0; if (i > 0 && st[i - 1].s === 'silent') o.mute = true; if (i > 0 && st[i - 1].s !== 'silent' && !st.slice(0, i).some((x) => ok(x.s) || x.s === 'part')) o.fresh = true;
    const j = edge((s) => s === 'yes'); if (now.s === 'yes' && j !== i) { const g = first(j); if (g[0] !== f[0]) { o.named = g.slice(0, 2); delete o.instead; if (g[2]) o.instead = g[2]; } }
    // a package that pins its partner (~19.2) allowed the major long before it allowed the newest release of it: since = the major, full = today's newest release
    if (i > 0 && st[i - 1].s === 'part' && !o.named) { const g = first(edge((s) => ok(s) || s === 'part')); if (g[0] !== f[0]) { o.full = f[2] ? [f[2], f[1]] : (o.low || o.since); o.since = g.slice(0, 2); delete o.low; delete o.instead; if (g[2]) o.instead = g[2]; } }
    // older lines that got it too: the end of an older major that allows it although later versions in between did not
    const lead = major(o.full ? o.since[0] : runs[i][0]); o.older = pkg.tops.filter(([v]) => major(v) < lead && major(v) > 0).map(([v, d]) => { let k = 0; while (k < n && compare(runs[k + 1][0], v) <= 0) k++; if (!meant(st[k].s, d)) return null; let b = k; while (b > 0 && ok(st[b - 1].s) && major(runs[b - 1][0]) === major(v)) b--; return major(runs[b][0]) === major(v) ? [runs[b][0], runs[b][1]] : [`${major(v)}.0.0`, null]; }).filter(Boolean);
    if (!o.older.length) delete o.older;
  } else { // the last version that did allow it, if anybody can have meant it: a range without an end from before that major existed is no advice
    let i = n - 1; while (i >= 0 && !(ok(st[i].s) && meant(st[i].s, runs[i + 1][5] || runs[i][1]))) i--;
    if (i >= 0) { o.lost = [runs[i + 1][0], runs[i + 1][1]]; o.last = runs[i + 1][4] ? [runs[i + 1][4], runs[i + 1][5]] : [runs[i][0], runs[i][1]]; }
    for (const [tag, v, d, a] of pkg.ahead || []) if (a[id] && ok(allows(a[id][0], maj).s)) { o.ahead = [tag, v, d]; break; }
  }
  return o;
}
/** Which run was the newest version on a given day? For charts and shares over time. */
export function onDay(pkg, id, day) { let hit = null; for (const r of pkg.runs[id] || []) if ((r[6]?.e?.[1] || r[1]) <= day) hit = r; return hit; }
/** The newest version we know of that fits a range, or null when we can't be sure. */
export function pick(pkg, range) {
  let r; try { r = new Range(range); } catch { return null; } if (r.test(pkg.v)) return pkg.v;
  const c = pkg.tops.map(([v]) => v).filter((v) => r.test(v)); if (c.length) return c.sort(compare).at(-1);
  const exact = minVersion(r)?.version; return exact && /^[=v]?\d+\.\d+\.\d+$/.test(range.trim()) ? exact : null;
}
/** What does version v of a package ask for? */
export function asksAt(pkg, id, v) { let hit = null; for (const r of pkg.runs[id] || []) if (compare(r[0], v) <= 0) hit = r; return hit; }
