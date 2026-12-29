// Days on which a city's station wrote down no snow reading although it was cold and wet, and a neighbor within 16 miles measured snow.
// By hand, once: node projects/last-snow/tools/missed.mjs <work folder of us-cities.mjs, with st.txt and cache/<station>.gz>
// Writes data/missed.json: {city: [[day, tenths of an inch, index of the city's station, neighbor, miles]]}. Only cities where snow is no matter of course.
import { readFileSync, readdirSync, existsSync, writeFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { add, day, merge } from '../us.mjs';
import { dayAt, km } from '../snow.mjs';
import { stationName } from '../pages-us.mjs';
const g = process.argv[2], here = new URL('../data/', import.meta.url).pathname, NEAR = 25.5, us = JSON.parse(readFileSync(`${here}us.json`)), book = JSON.parse(gunzipSync(readFileSync(`${here}reports-us.json.gz`))).days, hist = JSON.parse(gunzipSync(readFileSync(`${here}history-us.json.gz`))).cities;
const st = new Map(readFileSync(`${g}/st.txt`, 'latin1').split('\n').map((l) => [l.slice(0, 11), [Number(l.slice(12, 20)), Number(l.slice(21, 30)), Number(l.slice(31, 37)), l.slice(41, 71).trim()]]));
const have = readdirSync(`${g}/cache`).map((f) => f.slice(0, 11)).filter((i) => st.has(i)), memo = new Map(), out = {}, extra = JSON.parse(readFileSync(`${here}extra.json`)), before = existsSync(`${here}missed.json`) ? JSON.parse(readFileSync(`${here}missed.json`)) : {}; // a city once on the list stays on it
const NAMES = { 'Falmouth Otis Afb': 'Otis Air Force Base', 'Dallas Faa Airport': 'Dallas FAA Airport', 'Portland Rfc City': 'Portland River Forecast Center', 'Dallas Hensley Field Nas': 'Dallas Naval Air Station', 'Pt Mugu Nf': 'Point Mugu', 'Seattle University Of Washin': 'University of Washington', 'Houston Weather Bureau City': 'Houston city office' };
const full = (s) => NAMES[s] || s.replace(/\bNm$/, 'National Monument').replace(/^W /, 'West ').replace('Interst Brg', 'Interstate Bridge').replace(/ Wr$/, ' Wildlife Refuge').replace(/^Mcallen/, 'McAllen');
const get = (id) => { if (!memo.has(id)) { const s = new Map(), f = `${g}/cache/${id}.gz`; if (existsSync(f)) for (const l of gunzipSync(readFileSync(f)).toString('latin1').split('\n')) if (/,(SNOW|SNWD|TMIN|PRCP),/.test(l)) add(s, l); memo.set(id, merge(s, book[id])); } return memo.get(id); };
for (const x of us) {
  const rows = (hist[x.slug]?.w || []).map((r) => r.split(',')), late = rows.filter((r) => Number(r[0]) >= 1995); if (!late.length || late.filter((r) => Number(r[4]) > 0).length / late.length > 0.85 && !before[x.slug]) continue;
  const main = x.parts[0][0], p = st.get(main), far = (i) => km(p[0], p[1], st.get(i)[0], st.get(i)[1]), near = have.filter((i) => far(i) <= NEAR && km(x.lat, x.lon, st.get(i)[0], st.get(i)[1]) <= NEAR && Math.abs(st.get(i)[2] - p[2]) < 200).sort((a, b) => far(a) - far(b)), l = [];
  for (const r of rows) {
    const y = Number(r[0]), part = Number(r.at(-1)), raw = get(x.parts[part][0]).get(y); if (!raw) continue;
    const gap = (o) => day(raw[o])?.r && raw[o].PRCP > 0, snow = (i, o) => { const v = get(i).get(y)?.[o]; return v && day(v)?.s > 0 ? day(v).s : 0; };
    raw.forEach((d, o) => {
      if (!gap(o)) return; const others = near.filter((i) => i !== x.parts[part][0]);
      let hit = others.find((i) => snow(i, o)), v = hit && snow(hit, o);
      // Stations read in the morning book the snow of a day on the next one.
      if (!hit && raw[o + 1] && !gap(o + 1) && !(day(raw[o + 1])?.s > 0)) { hit = others.find((i) => i.startsWith('USC') && snow(i, o + 1)); v = hit && snow(hit, o + 1); }
      if (hit && v >= 1 && !extra[x.slug]?.days?.some((e) => Math.abs(Date.parse(e[0]) - Date.parse(dayAt(y, o))) <= 864e5)) l.push([dayAt(y, o), v, part, full(stationName(hit, st.get(hit)[3])), Math.max(1, Math.round(far(hit) / 1.609))]);
    });
  }
  if (l.length) out[x.slug] = l;
}
writeFileSync(`${here}missed.json`, `{\n${Object.entries(out).map(([k, v]) => `${JSON.stringify(k)}:${JSON.stringify(v)}`).join(',\n')}\n}\n`);
for (const [k, v] of Object.entries(out)) console.log(k, v.length, v.at(-1).join(' '));
