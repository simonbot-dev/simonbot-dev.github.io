// Collects the readings and writes three kinds of files to data/:
//   history-<country>.json.gz  one short line per city and finished winter. Rebuilt once a year in late summer, or when it is missing or a city is new.
//   now-<country>.json      the running winter, fetched fresh every night. A failed night leaves yesterday's file, the page then says how old it is.
// Nothing else is kept, so a night that goes wrong can never damage an older one.
// Usage: node projects/last-snow/fetch.mjs [us|de] [history]
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { gzipSync, gunzipSync } from 'node:zlib';
import { winter, pack, sure, dayAt, winterOf, offset, F } from './snow.mjs';
import * as US from './us.mjs';
import * as DE from './de.mjs';
const data = new URL('./data/', import.meta.url).pathname, load = (f) => (existsSync(data + f) ? JSON.parse(f.endsWith('.gz') ? gunzipSync(readFileSync(data + f)) : readFileSync(data + f, 'utf8')) : null);
const TODAY = process.env.TODAY || new Date().toISOString().slice(0, 10);
const lines = (o) => '{\n' + Object.entries(o).map(([k, v]) => `${JSON.stringify(k)}:${k === 'cities' ? lines(v) : JSON.stringify(v)}`).join(',\n') + '\n}\n';
const save = (f, o) => { writeFileSync(data + f, f.endsWith('.gz') ? gzipSync(lines(o), { level: 9 }) : lines(o)); console.log(f, Object.keys(o.cities).length, 'cities'); };
const row = (w, from) => [...pack(w), ...Array(F.length - pack(w).length).fill(null), from].join(',');
export const each = async (list, n, fn) => { const q = [...list]; await Promise.all(Array.from({ length: n }, async () => { while (q.length) await fn(q.shift()); })); };
const extra = load('extra.json') || {}, missed = load('missed.json') || {};
/** Snow days added by hand (with their source) or taken from a neighbor for a day the station left empty: [day, amount, index of the station in the city's list, inches on the ground] */
const added = (slug) => { const own = (extra[slug]?.days || []).map(([d, s, i = 0, g]) => [d, s, i, g]), has = new Set(own.map((d) => d[0])); return own.concat((missed[slug] || []).filter((d) => !has.has(d[0])).map(([d, s, i]) => [d, s, i])); };

/** Chooses one station per winter: the main one if it was well observed, otherwise the nearest neighbour that was. */
export function settle(parts, through, opt, more = []) {
  const years = new Set(parts.flatMap((m) => [...m.keys()])), rows = [], days = [], months = Array(12).fill(0);
  for (const [d, s, i = 0, g] of more) { const y = winterOf(d), o = offset(d), m = parts[i] || parts[0], w = m.get(y) || []; w[o] = { d: null, n: null, ...w[o], ...(s > 0 ? { s, t: true } : {}), ...(g === undefined ? {} : { d: g }), k: true, r: false }; m.set(y, w); }
  for (const y of [...years].filter((y) => y <= through).sort((a, b) => a - b)) {
    const all = parts.map((m, i) => ({ i, m: m.get(y) })).filter((x) => x.m).map((x) => ({ ...x, w: winter(y, (o) => x.m[o], opt) }));
    const best = all.find((x) => sure(x.w)) || all.sort((a, b) => b.w.known - a.w.known)[0]; if (!best || (best.w.known < 20 && !best.w.days)) continue;
    rows.push(row(best.w, best.i));
    best.m.forEach((d, o) => { if (d?.s > 0) { days.push([dayAt(y, o), d.s, d.d]); if (y > through - 30) months[Number(dayAt(y, o).slice(5, 7)) - 1]++; } });
  }
  return { rows, days, months };
}
/** Of all snow days we keep every one where there are few, else the biggest and the latest. */
export const keep = (days) => (days.length <= 70 ? days : [...new Set([...days].sort((a, b) => b[1] - a[1]).slice(0, 12).concat(days.slice(-15)))].sort((a, b) => (a[0] < b[0] ? -1 : 1)));

const through = TODAY.slice(5) >= '08-20' ? winterOf(TODAY) - 1 : winterOf(TODAY) - 2;
async function country(c, cities, api, opt) {
  const old = load(`history-${c}.json.gz`), stale = !old || old.through < through || cities.some((x) => !old.cities[x.slug]) || process.argv.includes('history') || api.due?.();
  if (stale) try {
    await api.prepare?.(cities); const out = {}; let bad = 0;
    await each(cities, 6, async (x) => { try { const parts = []; for (const [i, p] of x.parts.entries()) parts.push(await api.history(p[0]).catch((e) => { if (i && /404/.test(e.message)) return new Map(); throw e; })); const s = settle(parts, through, opt, added(x.slug)); out[x.slug] = { m: s.months, n: s.days.length, d: keep(s.days), w: s.rows }; } catch (e) { if (bad++ < 5) console.log(x.slug, e.message); } });
    const last = Object.values(out).filter((x) => Number(x.w.at(-1)?.split(',')[0]) === through).length;
    if (last < cities.length * 0.9) throw new Error(`only ${last} of ${cities.length} cities have the winter ${through}`);
    save(`history-${c}.json.gz`, { through, cities: Object.fromEntries(cities.filter((x) => out[x.slug]).map((x) => [x.slug, out[x.slug]])) });
  } catch (e) { console.log(`::warning::history ${c}: ${e.message}`); if (!old) throw e; }
  const h = load(`history-${c}.json.gz`), from = dayAt(h.through + 1, 0), now = await api.now(cities, from), out = {};
  for (const x of cities) {
    const { store, prelim = null } = now.get(x.slug) || {}; if (!store?.size) continue;
    const ys = [...store.keys()].sort((a, b) => a - b); let asOf = null;
    for (const y of ys) store.get(y).forEach((d, o) => { if (d?.k) asOf = dayAt(y, o); });
    if (!asOf) continue;
    const to = (y) => (winterOf(asOf) === y ? Math.round((Date.parse(asOf) - Date.UTC(y, 6, 1)) / 864e5) : 365), days = [];
    const w = ys.filter((y) => y > h.through && y <= winterOf(asOf)).map((y) => { store.get(y).forEach((d, o) => { if (d?.s > 0) days.push([dayAt(y, o), d.s, d.d]); }); return row(winter(y, (o) => store.get(y)[o], { ...opt, to: to(y) }), 0); });
    out[x.slug] = { asOf, prelim: prelim && prelim <= asOf ? prelim : null, d: days, w };
  }
  const newest = Object.values(out).map((x) => x.asOf).sort().at(-1), fresh = Object.values(out).filter((x) => Date.parse(TODAY) - Date.parse(x.asOf) <= 7 * 864e5).length;
  if (fresh < cities.length * 0.8) throw new Error(`only ${fresh} of ${cities.length} cities have readings of the last week`);
  save(`now-${c}.json`, { checked: TODAY, day: newest, cities: out });
}

// Readings from the weather service's daily reports for days the archive leaves empty: one book for closed winters, a small one for the running winter.
const book = load('reports-us.json.gz') || { asked: {}, days: {} }, fresh = load('reports-now.json') || {}, shelf = (f, o) => { const s = JSON.stringify(o).replace(/("US\w{9}")/g, '\n$1') + '\n'; writeFileSync(data + f, f.endsWith('.gz') ? gzipSync(s, { level: 9 }) : s); };
const ago = (n) => new Date(Date.parse(TODAY) - n * 864e5).toISOString().slice(0, 10);
const us = {
  due: () => !book.until,
  prepare: async (cities) => {
    for (const [id, days] of Object.entries(fresh)) Object.assign(book.days[id] ||= {}, days);
    if (!process.env.REPORTS) try { await US.backfill(book, cities, ago(10)); } catch (e) { console.log(`::warning::daily reports: ${e.message}`); }
    shelf('reports-us.json.gz', book);
  },
  history: async (id) => US.read(US.merge(await US.station(id), book.days[id])),
  now: async (cities, from) => {
    const ids = [...new Set(cities.map((x) => x.parts[0][0]))], got = await US.since(from, TODAY, ids), keep = {}, end = {}; let down = 0;
    for (const id of ids) {
      const s = got.get(id), y = Math.max(...s.keys()); end[id] = s.size ? dayAt(y, s.get(y).length - 1) : from;
      keep[id] = US.prune(s, Object.fromEntries(Object.entries({ ...book.days[id], ...fresh[id] }).filter(([d]) => d >= from))); US.merge(s, keep[id]);
    }
    for (let i = 1; i <= 9 && down < 2; i++) { const d = ago(i); if (d < from) continue;
      try { const f = process.env.REPORTS ? `${process.env.REPORTS}/cli-${d}.json` : null, list = US.reports(f ? JSON.parse(readFileSync(f, 'utf8')) : await US.json(US.REPORTS + d)); down = 0;
        for (const x of cities) { const id = x.parts[0][0], e = US.fill(got.get(id), d, list, x.at); if (e) keep[id][d] = e; }
      } catch (e) { down++; console.log(`::warning::daily reports for ${d}: ${e.message}`); } } // the archive follows two days later anyway
    shelf('reports-now.json', Object.fromEntries(Object.entries(keep).filter(([, v]) => Object.keys(v).length)));
    const prelim = (id) => Object.keys(keep[id]).filter((d) => d > end[id]).sort()[0];
    return new Map(cities.map((x) => [x.slug, { store: US.read(got.get(x.parts[0][0])), prelim: prelim(x.parts[0][0]) }]));
  } };

if (import.meta.url === `file://${process.argv[1]}`) {
  const only = process.argv.slice(2).filter((a) => a !== 'history'), jobs = { us: () => country('us', load('us.json'), us, { cover: 1 }), de: () => country('de', load('de.json'), DE.api, { cover: 1 }) }; let failed = 0;
  for (const c of only.length ? only : ['us', 'de']) try { await jobs[c](); } catch (e) { failed++; console.log(`::warning::${c}: ${e.message}. Yesterday's readings stay.`); }
  if (failed && !['us', 'de'].every((c) => existsSync(`${data}now-${c}.json`))) process.exit(1);
}
