// Run once by hand: chooses the station for every German city page. SAMPLES = folder with the DWD samples (see de.mjs), station list KL.txt beside them.
// Usage: SAMPLES=<folder> node projects/last-snow/tools/de-cities.mjs  ->  data/de.json (run maps.mjs afterwards)
import { readFileSync, writeFileSync, readdirSync } from 'node:fs';
import { api } from '../de.mjs';
import { winter, sure, km } from '../snow.mjs';
import { slugify } from '../../../kit/site.mjs';
const dir = process.env.SAMPLES, S = [];
for (const l of readFileSync(`${dir}/KL.txt`, 'utf8').split(/\r?\n/)) { const m = l.match(/^\s*(\d+)\s+(\d{8})\s+(\d{8})\s+(-?\d+)\s+(-?[\d.]+)\s+(-?[\d.]+)\s+(.*?)\s{2,}(\S+)/); if (m) S.push({ id: m[1].padStart(5, '0'), from: m[2], to: m[3], el: +m[4], lat: +m[5], lon: +m[6], name: m[7].trim(), land: m[8] }); }
const have = new Set(readdirSync(dir).filter((f) => /^KL_\d/.test(f)).map((f) => f.slice(3, 8))), good = [];
for (const s of S.filter((s) => have.has(s.id))) {
  const st = await api.history(s.id), rows = [...st].sort((a, b) => a[0] - b[0]).map(([y, d]) => winter(y, (o) => d[o], y === 2026 ? { to: 180 } : {}));
  s.years = rows.filter((w) => sure(w) && w.y < 2026).map((w) => w.y); s.ten = s.years.filter((y) => y >= 2016).length; s.now = rows.at(-1).y === 2026 ? rows.at(-1).known : 0;
  let f = 0, n = 0; for (const y of [2023, 2024, 2025]) (st.get(y) || []).forEach((d, o) => { if (o > 123 && o < 270) { n++; if (d?.t || d?.n > 5) f++; } }); if (s.now >= 90 && s.years.length >= 8 && s.ten >= 4) good.push(s);
}
console.log(good.length, 'stations with snow depth now and at least 20 winters');
const places = JSON.parse(readFileSync(new URL('./de-places.json', import.meta.url))).map(([name, land, pop, lat, lon]) => ({ name, land, pop, lat, lon })), pages = [], far = [];
// Mountain stations stand for themselves, never for the town in the valley.
const PEAKS = { 'Brocken': 'Brocken', 'Zugspitze': 'Zugspitze', 'Feldberg/Schwarzwald': 'Feldberg im Schwarzwald', 'Großer Arber': 'Großer Arber', 'Kahler Asten': 'Kahler Asten', 'Fichtelberg': 'Fichtelberg im Erzgebirge', 'Schmücke': 'Schmücke im Thüringer Wald', 'Wasserkuppe': 'Wasserkuppe', 'Hohenpeißenberg': 'Hohenpeißenberg', 'Kleiner Feldberg/Taunus': 'Kleiner Feldberg im Taunus', 'Weinbiet': 'Weinbiet', 'Wendelstein': 'Wendelstein', 'Schauinsland': 'Schauinsland' };
const peak = (s) => s.name in PEAKS;
// Where the station belongs to a smaller place than the city next to it, the page carries that place's name.
const own = { 'Lüdenscheid': 'Lüdenscheid', 'Montabaur': 'Montabaur', 'Geisenheim': 'Geisenheim', 'Friesoythe-Altenoythe': 'Friesoythe', 'Mühldorf': 'Mühldorf am Inn', 'Lüdinghausen-Brochtrup': 'Lüdinghausen', 'Diepholz': 'Diepholz', 'Bassum': 'Bassum', 'Müllheim': 'Müllheim', 'Dippoldiswalde-Reinberg': 'Dippoldiswalde', 'Rahden-Kleinendorf': 'Rahden', 'Treuen': 'Treuen', 'Marienberg': 'Marienberg', 'Seehausen': 'Seehausen in der Altmark', 'Geringswalde-Altgeringswalde': 'Geringswalde', 'Kiefersfelden-Gach': 'Kiefersfelden', 'Fichtelberg/Oberfranken-Hüttstadl': 'Fichtelberg in Oberfranken', 'Attenkam': null, 'Schwandorf': 'Schwandorf', 'Lippspringe, Bad': 'Paderborn' };
const force = { 'München': '03379', 'Köln': '02667', 'Berlin': '00403', 'Hamburg': '01975', 'Stuttgart': '04928', 'Frankfurt am Main': '01420', 'Dresden': '01048', 'Leipzig': '02928', 'Nürnberg': '03668', 'Hannover': '02014' };
for (const c of places) {
  const r = c.pop >= 100000 ? 22 : 13, s = force[c.name] ? { ...S.find((x) => x.id === force[c.name]), d: 0 } : good.map((s) => ({ ...s, d: km(c.lat, c.lon, s.lat, s.lon) })).filter((s) => s.d <= r && !peak(s) && (c.pop >= 60000 || s.years.length >= 20)).map((s) => ({ ...s, score: Math.min(70, s.years.length) / 2 + (s.years.length < 20 ? -12 : 0) + s.ten * 2 - 3 * s.d + (s.name.startsWith(c.name.split(' ')[0]) ? 15 : 0) })).sort((a, b) => b.score - a.score)[0];
  if (!s) { far.push(c); continue; }
  const near = pages.find((p) => p.main === s.id || km(s.lat, s.lon, ...p.at) < 12); if (near) { near.also.push([c.name, c.pop]); continue; }
  const name = s.name in own ? own[s.name] : c.name; if (name === null) continue;
  pages.push({ ...c, name, main: s.id, at: [s.lat, s.lon], el: s.el, station: s.name, also: name !== c.name && c.name !== 'Koblenz' && !/in Bayern/.test(c.name) ? [[c.name, c.pop]] : [] });
}
for (const s of S.filter((s) => peak(s) && s.years?.length >= 20 && s.now >= 60)) { const c = places.map((p) => ({ p, d: km(p.lat, p.lon, s.lat, s.lon) })).sort((a, b) => a.d - b.d)[0].p; pages.push({ name: PEAKS[s.name], land: s.land, pop: 0, lat: s.lat, lon: s.lon, main: s.id, at: [s.lat, s.lon], el: s.el, station: s.name, also: [], peak: true }); }
for (const c of far.filter((c) => c.pop >= 30000)) { const n = pages.filter((p) => !p.peak).map((p) => ({ p, d: km(c.lat, c.lon, ...p.at) })).sort((a, b) => a.d - b.d)[0]; if (n.d <= 25) n.p.also.push([c.name, c.pop]); else console.log('nobody near', c.name, c.pop); }
const out = pages.filter((p) => { const m = S.find((s) => s.id === p.main), miss = [2017, 2018, 2019, 2020, 2021, 2022, 2023, 2024, 2025].filter((y) => !m.years.includes(y)).length; if (miss > 4) console.log('too many gaps:', p.name); return miss <= 4; }).map((p) => { const m = S.find((s) => s.id === p.main), got = new Set(m.years), parts = [[m.id, m.name, 0]];
  const cand = S.filter((x) => x.years && x.id !== m.id && Math.abs(x.el - m.el) <= 80).map((x) => ({ ...x, d: km(m.lat, m.lon, x.lat, x.lon) })).filter((x) => x.d <= 25);
  for (let i = 0; i < 3; i++) { const b = cand.map((x) => ({ x, gain: x.years.filter((y) => !got.has(y)).length + 5 * x.years.filter((y) => !got.has(y) && y >= 2015).length })).filter((v) => v.gain >= 5).sort((v, w) => w.gain - w.x.d / 2 - (v.gain - v.x.d / 2))[0]; if (!b) break; for (const y of b.x.years) got.add(y); parts.push([b.x.id, b.x.name, Math.round(b.x.d)]); }
  // Closed stations nearby, for the winters before. They are not among the samples; fetch.mjs only takes the winters they observed well.
  const first = Math.min(...got), old = p.peak ? [] : S.filter((x) => !have.has(x.id) && Math.abs(x.el - m.el) <= 80 && first - Number(x.from.slice(0, 4)) >= 8 && Number(x.to.slice(0, 4)) - Number(x.from.slice(0, 4)) >= 12).map((x) => ({ ...x, d: km(m.lat, m.lon, x.lat, x.lon) })).filter((x) => x.d <= 16).sort((a, b) => a.d - b.d);
  for (const x of old.slice(0, 2)) if (parts.length < 5) parts.push([x.id, x.name, Math.round(x.d)]);
  return { slug: slugify(p.name.replace(/ü/g, 'ue').replace(/ö/g, 'oe').replace(/ä/g, 'ae').replace(/Ü/g, 'Ue').replace(/Ö/g, 'Oe').replace(/Ä/g, 'Ae').replace(/ \(.*\)| am Main$| an der .*$| am Neckar$/g, '')), name: p.name, state: p.land, ...(p.peak ? { peak: true } : {}), pop: p.pop, lat: p.lat, lon: p.lon, at: p.at, km: Math.round(km(p.lat, p.lon, ...p.at)), el: p.el, parts, also: p.also.sort((a, b) => b[1] - a[1]).map((a) => a[0]), n: got.size, missing: [2016, 2017, 2018, 2019, 2020, 2021, 2022, 2023, 2024, 2025].filter((y) => !got.has(y)) }; });
writeFileSync(new URL('../data/de.json', import.meta.url), '[\n' + out.map(({ n, missing, ...c }) => JSON.stringify(c)).join(',\n') + '\n]\n');
for (const c of out) console.log(c.pop, c.name, '|', c.parts.map((p) => `${p[1]} ${p[2]}`).join(' + '), '| km', c.km, 'el', c.el, 'n', c.n, 'fehlt', c.missing.join(','), '|', c.also.slice(0, 4).join(', '));
