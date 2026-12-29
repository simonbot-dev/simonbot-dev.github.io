// Joins the three sources into one record per journal. List prices and payments stay in separate fields and are never mixed or converted into each other.
import { archive, merge, track, at, inGap, usd, change, amounts, ARCHIVE_DAYS, quantile } from './lib.mjs';
import { slugify } from '../../kit/site.mjs';
export const COHORT = '2018-01-09'; // the first archived list in which most journals state a fee

/** The diary on Neon: per ISSN what the lists said since we look ourselves, and the last day the journal was listed. */
export function diary(x) {
  const by = new Map(), last = new Map(x.checked?.map((c) => [c[0], c[3]]) || []), facts = Map.groupBy(x.facts.filter((f) => f[1] === 'fee'), (f) => f[0]);
  for (const [id, key, data, listed] of x.subjects) {
    const l = (facts.get(id) || []).sort((a, b) => (a[4] < b[4] ? -1 : 1)), said = [];
    l.forEach((f, i) => { said.push([f[4], f[3]]); if (f[6] && l[i + 1]?.[4] !== f[6]) said.push([f[6], '?']); });
    for (const i of data?.issn || [key]) { const o = by.get(i); by.set(i, { said: [...(o?.said || []), ...said], last: listed ? null : last.get(id) || null }); }
  }
  return by;
}

export function model({ day, journals, paid, money }, x, tsv) {
  const old = new Map(archive(tsv).flatMap((a) => a.issn.map((i) => [i, a.said]))), led = diary(x), rates = money.rates;
  const pays = new Map(paid.journals.flatMap((p) => p.issn.map((i) => [i, p]))), used = new Set(), pick = (m, l) => { for (const i of l) if (m.has(i)) return m.get(i); return null; };
  const history = (issn) => { const past = pick(old, issn) || [], own = pick(led, issn); return { said: merge(past, own?.said || []), own }; };
  const all = journals.map((j) => {
    const p = pick(pays, j.issn), { said } = history(j.issn); if (p) used.add(p);
    if (said.at(-1)?.[1] !== j.fee) said.push([day, j.fee]); // the diary keeps an unstated price open for a while, today's list does not
    return { ...j, said, listed: true, paid: p, house: p?.publisher || null, usd: usd(j.fee, rates) };
  });
  for (const p of paid.journals) if (!used.has(p)) {
    const { said, own } = history(p.issn), i = said.findLastIndex(([, c]) => /^[A-Z0]/.test(c)), off = said.slice(i + 1).find(([, c]) => c === '-');
    all.push({ issn: p.issn, name: p.name, publisher: p.publisher, house: p.publisher, fee: null, said, listed: false, paid: p, subjects: [], articles: 0, hybrid: p.hybrid, usd: null,
      old: i < 0 ? null : { fee: said[i][1], day: off ? ARCHIVE_DAYS[ARCHIVE_DAYS.indexOf(off[0]) - 1] || said[i][0] : own?.last || said[i][0] } });
  }
  for (const j of all) {
    j.track = track(j.said); j.priced = /^[A-Z]/.test(j.fee || '');
    const s = j.track?.sound, a = s && j.priced && !inGap(j.track, COHORT) ? at(s, COHORT) : null; j.rise = a ? s.at(-1)[1] / a - 1 : null;
    const ys = Object.keys(j.paid?.years || {}).map(Number); j.lastPaid = ys.length ? ys.findLast((y) => j.paid.years[y][0] >= 20 && y >= ys.at(-1) - 2) || ys.at(-1) : null; // the newest year often holds only a handful so far
  }
  return all;
}

/** Same journals, same currency, from the first list to today: how the price of each stands against its own price then (= 100). */
export function cohort(all, day) {
  const g = all.filter((j) => j.rise !== null && !j.track.gaps.some(([, b]) => b > COHORT)), days = [...ARCHIVE_DAYS.filter((d) => d >= COHORT), day].filter((d, i, l) => l.indexOf(d) === i);
  const pts = days.map((d) => { const v = Float64Array.from(g, (j) => (at(j.track.sound, d) / at(j.track.sound, COHORT)) * 100).sort(); return [d, quantile(v, 0.25), quantile(v, 0.5), quantile(v, 0.75)]; }), r = g.map((j) => j.rise).sort((a, b) => a - b);
  return { n: g.length, pts, median: quantile(r, 0.5), up: r.filter((v) => v > 0).length / r.length, down: r.filter((v) => v < 0).length / r.length, doubled: r.filter((v) => v >= 1).length / r.length, sorted: r };
}

/** All changes between two neighbouring looks, newest first: [{day, before, items: [{j, kind, ...}]}] */
export function changes(all, day, more) {
  const days = [...new Set([...ARCHIVE_DAYS, ...more, day])].sort(), out = new Map();
  for (const j of all) for (let i = 1; i < j.said.length; i++) { const c = change(j.said[i - 1][1], j.said[i][1]); if (!c) continue; const d = j.said[i][0]; if (!out.has(d)) out.set(d, []); out.get(d).push({ j, ...c }); }
  return [...out].sort((a, b) => (a[0] < b[0] ? 1 : -1)).map(([d, items]) => ({ day: d, before: days[days.indexOf(d) - 1], items: items.sort((a, b) => (b.j.articles || 0) - (a.j.articles || 0) || (a.j.name < b.j.name ? -1 : 1)) }));
}

/** Which journals get a page, and under which address. An address once given is kept for good. */
export function addresses(all, known, { max = 4300, index = 1180 } = {}) {
  const weight = (j) => (j.paid?.n || 0) + (j.articles || 0) / 40, has = (j) => j.issn.map((i) => known[i]).find(Boolean), steps = (j) => j.track?.pts.length || 0;
  const fit = all.filter((j) => has(j) || j.paid?.n >= 10 || (steps(j) >= 2 && j.articles >= 800) || j.articles >= 6000).sort((a, b) => !!has(b) - !!has(a) || weight(b) - weight(a)), taken = new Set(Object.values(known)), map = {};
  let n = 0; for (const j of fit) {
    let s = has(j); if (!s) { if (n >= max) continue; const base = slugify(j.name).slice(0, 70).replace(/-$/, '') || `issn-${j.issn[0].toLowerCase()}`; s = taken.has(base) ? `${base}-${j.issn[0].toLowerCase()}` : base; }
    taken.add(s); map[j.issn[0]] = s; j.slug = s; n++;
  }
  const good = fit.filter((j) => j.slug && ((j.lastPaid && j.paid.n >= 20) || (steps(j) >= 3 && j.articles >= 2000))).sort((a, b) => weight(b) - weight(a)).slice(0, index); for (const j of good) j.index = true;
  return map;
}

/** Up to three journals in the same field that ask less, chosen by a fixed rule: same subject, same language, at least 300 articles, most articles first. */
export function cheaper(j, bySubject) {
  const s = [...(j.subjects || [])].sort((a, b) => bySubject.get(a).length - bySubject.get(b).length)[0]; if (!s) return null;
  const pool = bySubject.get(s).filter((k) => k !== j && k.articles >= 300 && (k.english || !j.english) && !k.other).sort((a, b) => b.articles - a.articles), free = pool.filter((k) => k.fee === '0'), less = j.usd ? pool.filter((k) => k.usd && k.usd <= j.usd * 0.7) : [];
  const list = j.fee === '0' ? free.slice(0, 3) : [...less.slice(0, 2), ...free].slice(0, 3); return list.length ? { subject: s, list: list.sort((a, b) => (a.usd || 0) - (b.usd || 0)) } : null;
}
export { amounts };
