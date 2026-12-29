// Reads data/orte.tsv.gz and works out what the pages, the search and the assistants need.
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { easy, bare, km, way, WAY } from './model.mjs';
import { LAND, REGION, WHERE, LISTS } from './laender.mjs';

export const rows = (file) => gunzipSync(readFileSync(file)).toString().split('\n').map((l) => { const r = l.split('\t'); return { q: r[0], cc: r[1], adm: r[2], today: r[3], local: r[4], kind: r[5], lat: +r[6], lon: +r[7], pop: +r[8], dist: r[9], wiki: r[10], names: r[11].split('|').map((x) => { const [n, from, to, old, two] = x.split('~'); return { n, from, to, old: !!old, two: two === '2', by: two || '' }; }) }; });
export const late = (x) => x.from >= '1933' && x.from <= '1945'; // names given under the Nazis
/** Adds: name (the old name it is known by), region, near (bigger town), twins (others with the same old name), list. */
export function places(file) {
  // the town and its municipality are often two entries: keep the bigger one
  const all = [], same = new Map(); for (const p of rows(file).sort((a, b) => b.pop - a.pop)) { const k = `${p.cc}${easy(p.today)}`, l = same.get(k) || []; if (l.some((o) => km(o, p) < 7 && o.names.some((x) => p.names.some((y) => easy(x.n) === easy(y.n))))) continue; same.set(k, [...l, p]); all.push(p); }
  for (const p of all) { p.name = (p.names.find((x) => !x.old && !late(x)) || p.names.find((x) => !x.old) || p.names[0]).n; p.key = bare(p.name); p.region = `${p.cc}.${p.adm}`; p.list = LISTS.find((l) => l.match(p)); p.sure = p.names.some((x) => x.by || x.from); }
  // a grid keeps the search for neighbours quick
  const cell = new Map(), k = (a, b) => `${a},${b}`; for (const p of all) { const c = k(Math.floor(p.lat * 2), Math.floor(p.lon * 2)); cell.set(c, [...(cell.get(c) || []), p]); }
  const around = (p, r) => { const o = []; for (let a = -r; a <= r; a++) for (let b = -r; b <= r; b++) for (const q of cell.get(k(Math.floor(p.lat * 2) + a, Math.floor(p.lon * 2) + b)) || []) if (q !== p && q.today !== p.today) o.push([km(p, q), q]); return o.sort((x, y) => x[0] - y[0]); };
  const towns = all.filter((p) => p.pop >= 15000 && p.kind === 'Stadt' && p.sure);
  for (const p of all) {
    const c = towns.filter((t) => t !== p && t.pop > 2 * p.pop && Math.abs(t.lat - p.lat) < 0.9 && Math.abs(t.lon - p.lon) < 1.4 && t.name !== p.name).map((t) => [km(p, t), t]).filter(([d]) => d > 1 && d < 90).sort((a, b) => a[0] / Math.log10(a[1].pop) ** 2 - b[0] / Math.log10(b[1].pop) ** 2)[0];
    p.near = c ? { town: c[1], km: Math.round(c[0]), way: way(p, c[1]) } : null;
  }
  const by = new Map(); for (const p of all) for (const n of new Set(p.names.filter((x) => !x.old).map((x) => bare(x.n)))) by.set(n, [...(by.get(n) || []), p]);
  for (const p of all) p.twins = [...new Set([...(by.get(p.key) || [])])].filter((x) => x !== p);
  return { all, around, by };
}
export const inRegion = (p, en = 0) => { const r = REGION[p.cc]?.[p.adm]?.[en], w = WHERE[p.cc]?.[en]; if (p.region === 'CZ.52') return en ? 'in Prague' : 'in Prag'; return r && w ? w.replace('X', r) : en ? `in ${LAND[p.cc][1]}` : LAND[p.cc][2]; };
export const region = (p, en = 0) => REGION[p.cc]?.[p.adm]?.[en] || '';
/** Breslau (Wrocław); only the present name where the old one was never common */
export const both = (t) => (t.names.every((x) => x.old) ? t.today : `${t.name} (${t.today})`);
export const nearText = (p, en = 0) => (p.near ? (en ? `${p.near.km} km ${p.near.way[1]} of ${both(p.near.town)}` : `${p.near.km} km ${p.near.way[0]} von ${both(p.near.town)}`) : '');
/** 1234 -> 1.200, 169793 -> 170.000 */
export const round = (n) => { if (n < 100) return n; const f = 10 ** Math.max(1, Math.floor(Math.log10(n)) - 1); return Math.round(n / f) * f; };
