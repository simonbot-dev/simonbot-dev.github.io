// Packs the night's result into one file for the build: pages, repositories, what changed between releases, and every name for the search box.
import { bit, standIn } from './lists.mjs';
import { successor, typed } from './why.mjs';
import { weight } from './model.mjs';
import { REPOS } from './repos.mjs';

const PART = /-(data|doc|docs|common|l10n|i18n|dbg|base|locales?|examples)$/;
export function compact({ m, lists, rels, history, looked, today, popDay, popTotal, famous }) {
  const live = rels.filter((r) => lists[r.code]), codes = m.live, hi = Object.fromEntries(history.codes.map((c, i) => [c, i]));
  const releases = rels.filter((r) => lists[r.code] || hi[r.code] !== undefined).map((r) => ({ ...r, live: Boolean(lists[r.code]), n: lists[r.code]?.map.size || null, listed: lists[r.code]?.date || null }));

  // Third-party repositories, and what Ubuntu or Debian itself offers under the same names
  const by = Object.fromEntries(looked.map((r) => [r.id, r])), inRepos = new Map();
  const repos = REPOS.map((r) => { const at = {}; for (const [k, x] of Object.entries(by[r.id]?.at || {})) at[k] = x && !x.error ? { n: x.n, date: x.date, main: x.main, label: x.label, ...(x.n && !Object.keys(x.main).length ? { only: Object.keys(x.names).sort((a, b) => a.length - b.length).slice(0, 6) } : {}) } : x;
    for (const [k, x] of Object.entries(by[r.id]?.at || {})) for (const [n, v] of Object.entries(x?.names || {})) { const o = inRepos.get(n) || {}; (o[r.id] ||= {})[k] = v; inRepos.set(n, o); }
    const mine = [...new Set(Object.values(at).flatMap((x) => Object.keys(x?.main || {})))], own = {}; for (const n of [...mine, ...(r.own || [])]) for (const c of codes) { const p = lists[c].map.get(n); if (p) (own[n] ||= {})[c] = p.v; }
    const about = {}; for (const x of Object.values(by[r.id]?.at || {})) for (const [n, t] of Object.entries(x?.about || {})) if (t && !m.known.has(n) && (famous.has(n) || mine.includes(n))) about[n] = t;
    return { id: r.id, at, own, about }; });
  const pages = m.pages.map((p) => ({ ...p, repos: inRepos.get(p.n) || null }));
  const outside = new Set([...famous, ...repos.flatMap((r) => Object.values(r.at).flatMap((x) => Object.keys(x?.main || {}).slice(0, 4)))]);
  const third = [...outside].filter((n) => !m.known.has(n) && inRepos.has(n)).map((n) => ({ n, repos: inRepos.get(n) }));

  const byName = new Map(m.pages.map((p) => [p.n, p]));
  // From one release to the next
  const score = (n) => m.score(n) + (famous.has(n) ? 3000 : 0), diffs = [];
  for (const os of ['ubuntu', 'debian']) { const l = live.filter((r) => r.os === os && r.code !== 'sid'); l.forEach((r, i) => {
    const from = (r.lts ? l.slice(0, i).filter((x) => x.lts) : l.slice(0, i)).at(-1); if (!from) return; const a = lists[from.code].map, b = lists[r.code].map;
    const gone = [...a.keys()].filter((n) => !b.has(n)), fresh = [...b.keys()].filter((n) => !a.has(n)), rank = (l, map) => l.map((n) => [n, score(n) * Math.min(4, weight(n, map.get(n)))]).filter((x) => x[1] > 0 && !PART.test(x[0])).sort((x, y) => y[1] - x[1]).map((x) => x[0]);
    const app = (map) => (n) => !['libs', 'oldlibs', 'libdevel', 'introspection', 'debug', 'doc', 'localization'].includes(map.get(n).sec);
    diffs.push({ from: from.code, to: r.code, nGone: gone.length, nFresh: fresh.length, kept: a.size - gone.length,
      gone: rank(gone, a).filter(app(a)).slice(0, 110).map((n) => [n, a.get(n).v, a.get(n).d || '', byName.get(n)?.rows.find((x) => x.code === r.code)?.next || successor(m.R[r.code], n, { v: a.get(n).v, s: a.get(n).s, t: standIn(a.get(n)), d: a.get(n).d })]),
      libs: rank(gone, a).filter((n) => !app(a)(n) && !/-dev$/.test(n)).slice(0, 60).map((n) => [n, a.get(n).v, '', successor(m.R[r.code], n, { v: a.get(n).v, s: a.get(n).s, t: null })]),
      fresh: rank(fresh, b).filter(app(b)).filter((n) => !standIn(b.get(n))).slice(0, 80).map((n) => [n, b.get(n).v, b.get(n).d || '']),
      all: gone.sort() });
  }); }

  // Every name: [name, Ubuntu releases, Debian releases, instead on the newest LTS, instead on Debian stable]
  const U = releases.filter((r) => r.os === 'ubuntu').map((r) => r.code), D = releases.filter((r) => r.os === 'debian').map((r) => r.code), index = [];
  const mask = (n, l) => l.reduce((s, c, i) => s + ((lists[c] ? lists[c].map.has(n) : bit(history.names.get(n)?.m || 0, hi[c])) ? 2 ** i : 0), 0);
  for (const n of [...m.known].sort()) {
    const u = mask(n, U), d = mask(n, D); if (!u && !d) continue;
    const next = (code, os) => { if (lists[code].map.has(n)) return 0; const own = byName.get(n)?.rows.find((r) => r.code === code); if (own) return typed(n, own.next)?.join(' ') || 0; const o = m.last(n, releases.filter((r) => r.os === os), os) || m.last(n, releases.filter((r) => r.os !== os), os === 'ubuntu' ? 'debian' : 'ubuntu'); const s = o && successor(m.R[code], n, o); return typed(n, s)?.join(' ') || 0; };
    index.push([n, u.toString(36), d.toString(36), u ? next(m.lts, 'ubuntu') : 0, d ? next(m.stable, 'debian') : 0]);
  }
  return { day: today, popDay, popTotal, releases, now: m.now, lts: m.lts, dev: m.dev, stable: m.stable, U, D, pages, third, repos, diffs, index };
}
