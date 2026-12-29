// Run once by hand, not in the workflow: chooses the station (and older neighbours for the years before it) for every US city page.
// Needs in the folder given: fresh.json (which stations report now) and the package all-the-cities (GeoNames, CC BY 4.0).
// Usage: node projects/last-snow/tools/us-cities.mjs <folder>  ->  projects/last-snow/data/us.json
import { readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { unpack } from '../snow.mjs';
import { slugify } from '../../../kit/site.mjs';
const dir = process.argv[2], need = createRequire(`${dir}/np/x.js`), all = need('all-the-cities'), fresh = JSON.parse(readFileSync(`${dir}/fresh.json`, 'utf8'));
const km = (a, b, c, d) => { const r = Math.PI / 180, x = Math.sin((c - a) * r / 2) ** 2 + Math.cos(a * r) * Math.cos(c * r) * Math.sin((d - b) * r / 2) ** 2; return 12742 * Math.asin(Math.sqrt(x)); };
const S = Object.entries(fresh).filter(([, s]) => s.st && s.inv?.SNOW).map(([id, s]) => ({ id, lat: s.st[0], lon: s.st[1], el: s.st[2], state: s.st[3], name: s.st[4], from: s.inv.SNOW[0], known: s.known / 146, snow: s.snow / 146, unk: s.unk, last: s.last }));
const old = readFileSync(`${dir}/inv.txt`, 'utf8').split('\n').filter((l) => /^US[WC]/.test(l) && l.slice(31, 35) === 'SNOW').map((l) => ({ id: l.slice(0, 11), lat: +l.slice(12, 20), lon: +l.slice(21, 30), from: +l.slice(36, 40), to: +l.slice(41, 45) }));
const meta = new Map(readFileSync(`${dir}/st.txt`, 'utf8').split('\n').map((l) => [l.slice(0, 11), { el: +l.slice(31, 37), state: l.slice(38, 40), name: l.slice(41, 71).trim() }]));
const boroughs = /^(Brooklyn|Queens|Manhattan|The Bronx|Staten Island|Koreatown|Hollywood|Van Nuys|Chinatown|Universal City|East Los Angeles|Valencia|Deer Valley|Maryvale|Alhambra|Tempe Junction|South Boston|New South Memphis|Meads|Ironville|East Independence|North Stamford|West Raleigh|East Hampton|North Peoria|East Chattanooga|Metairie Terrace)$/;
const cities = all.filter((c) => c.country === 'US' && !/^PPL[XQWH]/.test(c.featureCode) && c.population >= 2500 && !(boroughs.test(c.name) && c.adminCode !== 'FL')).map((c) => ({ name: c.name, state: c.adminCode, pop: c.population, lat: c.loc.coordinates[1], lon: c.loc.coordinates[0] })).sort((a, b) => b.pop - a.pop);
const hoods = /^(Jamaica|Washington Heights|Astoria|Sheepshead Bay|East .*|Elmhurst|Bushwick|Gravesend|Corona|Richmond Hill|Fordham|Flatbush|Canarsie|Kings Bridge|Brownsville|Forest Hills|Jackson Heights|Bayside|Parkchester|Flatlands|Cypress Hills|Ozone Park|Briarwood|Wakefield|Queens Village|Mott Haven|Borough Park|Sunset Park)$/;
const rename = { 'New York City': 'New York', 'Lexington-Fayette': 'Lexington', 'Washington, D.C.': 'Washington', 'Port Saint Lucie': 'Port St. Lucie', 'Saint George': 'St. George', 'Saint Cloud': 'St. Cloud', 'Barnstable': 'Hyannis', 'Saint Paul': 'St. Paul' };
// Where the weather service's official climate station of a city is not the closest one.
const official = { 'Houston TX': 'USW00012960', 'Jacksonville FL': 'USW00013889', 'New Orleans LA': 'USW00012916', 'Seattle WA': 'USW00024233', 'New York City NY': 'USW00094728', 'Orlando FL': 'USW00012815', 'Dallas TX': 'USW00003927', 'San Francisco CA': 'USW00023272', 'Newark NJ': 'USW00014734', 'Hartford CT': 'USW00014740', 'Norfolk VA': 'USW00013737', 'Detroit MI': 'USW00094847', 'Chicago IL': 'USW00094846', 'Montgomery AL': 'USW00013895', 'Baton Rouge LA': 'USW00013970', 'Los Angeles CA': 'USW00093134', 'Miami FL': 'USW00012839', 'Milwaukee WI': 'USW00014839', 'Tulsa OK': 'USW00013968', 'Springfield MO': 'USW00013995' };
const good = S.filter((s) => s.id !== 'USW00093765' /* Beaufort NC missed most snowfalls its neighbors measured */ && s.known >= 0.95 && s.last >= '20261222' && (s.id.startsWith('USW') || (s.snow >= 0.9 && s.from <= 1985)));
// First pass: which stations could matter? They are fetched outside (see README), the second pass reads them from <folder>/cache.
const wide = (c, r) => good.filter((s) => km(c.lat, c.lon, s.lat, s.lon) <= r);
if (process.argv[3] === 'list') {
  const ids = new Set(Object.values(official)); for (const c of cities) for (const s of c.pop >= 50000 ? wide(c, 35) : c.pop >= 8000 ? wide(c, 14) : wide(c, 14).filter((x) => x.id.startsWith('USW'))) ids.add(s.id);
  for (const id of [...ids]) { const p = old.find((x) => x.id === id); if (p) for (const x of old) if (x.from < 1950 && x.to - x.from >= 10 && Math.abs(x.lat - p.lat) < 0.25 && Math.abs(x.lon - p.lon) < 0.35 && km(p.lat, p.lon, x.lat, x.lon) <= 25 && Math.abs(meta.get(x.id).el - meta.get(id).el) <= 100) ids.add(x.id); }
  writeFileSync(`${dir}/ids.txt`, [...ids].join('\n') + '\n'); console.log(ids.size, 'stations'); process.exit();
}
// The better known name for the place a station stands in; the bigger neighbour is then listed as "also here".
const swap = { USW00014740: 'Hartford CT', USW00013737: 'Norfolk VA', USW00012897: 'Naples FL', USW00013899: 'Pensacola FL', USW00093730: 'Atlantic City NJ', USW00012838: 'Melbourne FL', USW00093184: 'Santa Ana CA', USW00094720: 'Hyannis MA', USW00012843: 'Vero Beach FL', USC00206658: 'Pontiac MI', USW00093738: 'Dulles VA', USW00004781: 'Islip NY', USW00012977: 'Sugar Land TX', USW00003816: 'Paducah KY', USW00093138: 'Palm Springs CA', USW00013877: 'Bristol TN' };
const pages = [], used = new Map(), skipped = [];
const lost = new Set(), rows = (id) => { try { return JSON.parse(readFileSync(`${dir}/rows/${id}.json`, 'utf8')).map(unpack); } catch { lost.add(id); return []; } }, memo = new Map();
// R = cold wet days without a snow reading in the last ten winters, W = badly observed winters among them, S = such days since the last snow
const risk = (id) => { if (!memo.has(id)) { const all = rows(id).filter((w) => w.y < 2026), r = all.filter((w) => w.y >= 2016), i = all.findLastIndex((w) => w.last !== null), since = i < 0 ? all.filter((w) => w.y >= 1996) : all.slice(i); memo.set(id, { R: r.reduce((a, w) => a + w.risk, 0), W: r.filter((w) => w.known < 90).length + (10 - r.length), S: since.reduce((a, w, k) => a + (k || i < 0 ? w.risk : w.riskAfter), 0) }); } return memo.get(id); };
const pick = (c, r) => good.map((s) => ({ ...s, d: km(c.lat, c.lon, s.lat, s.lon) })).filter((s) => s.d <= r && (s.id.startsWith('USW') || (s.d <= 9 && c.pop >= 8000))).map((s) => ({ ...s, score: Math.min(80, 2027 - s.from) - 2 * s.d - (s.id.startsWith('USC') ? 40 : 0) - Math.min(40, risk(s.id).R) - 6 * risk(s.id).W - 10 * Math.min(6, risk(s.id).S) })).filter((s) => risk(s.id).S <= 10 && risk(s.id).W <= 2 && risk(s.id).R <= 40).sort((a, b) => b.score - a.score)[0];
for (const c of cities.filter((c) => c.pop >= 50000)) {
  const o = official[`${c.name} ${c.state}`], s = o ? { ...S.find((x) => x.id === o), d: 0 } : pick(c, c.pop >= 300000 ? 35 : 28);
  if (!s?.id) { skipped.push({ c }); continue; }
  if (c.state === 'HI' && c.name !== 'Honolulu') continue;
  if (used.has(s.id)) { used.get(s.id).also.push([c.name, c.state]); continue; }
  const near = pages.find((p) => p.at && km(s.lat, s.lon, p.at[0], p.at[1]) < 30);
  if (near && !o) { near.also.push([c.name, c.state]); continue; } // a second station of the same city adds nothing
  const p = { ...c, main: s.id, at: [s.lat, s.lon], also: [] }; pages.push(p); used.set(s.id, p);
}
// Airports in the South that left the snow column empty for years. The weather service's daily reports close those gaps (see backfill in us.mjs), so they count after all.
const south = { 'Beaumont TX': 'USW00012917', 'Lafayette LA': 'USW00013976', 'Macon GA': 'USW00003813', 'Columbus GA': 'USW00093842', 'Gainesville FL': 'USW00012816', 'Daytona Beach FL': 'USW00012834', 'Victoria TX': 'USW00012912', 'McAllen TX': 'USW00012959', 'Brownsville TX': 'USW00012919' };
for (const [k, id] of Object.entries(south)) {
  const c = cities.find((c) => `${c.name} ${c.state}` === k), s = old.find((x) => x.id === id); if (!c) { console.log('not in the list of places:', k); continue; }
  const drop = (l, f) => { for (let i = l.length; i--;) if (f(l[i])) l.splice(i, 1); }; drop(skipped, (x) => x.c === c); for (const p of pages) drop(p.also, ([n, st]) => n === c.name && st === c.state);
  const p = { ...c, main: id, at: [s.lat, s.lon], also: [] }; pages.push(p); used.set(id, p);
}
// Smaller places with a good station of their own, away from the pages we already have.
for (const c of cities.filter((c) => c.pop < 50000)) {
  const s = pick(c, 14); if (!s || used.has(s.id) || (s.id.startsWith('USC') && s.from > 1950)) continue;
  if (pages.some((p) => km(c.lat, c.lon, p.lat, p.lon) < (s.id.startsWith('USC') ? 90 : 40))) continue;
  if (s.id.startsWith('USC') && c.pop < 8000) continue;
  if (c.state === 'HI') continue;
  const p = { ...c, main: s.id, at: [s.lat, s.lon], also: [] }; pages.push(p); used.set(s.id, p);
}
for (const p of pages) if (swap[p.main]) { const [, name, state] = swap[p.main].match(/^(.*) (..)$/); if (name === p.name) continue; const c = cities.find((x) => x.name === name && x.state === state); p.also = [[p.name, p.state], ...p.also.filter(([n]) => n !== name)]; Object.assign(p, c || { name, state }); if (!c) console.log('not in the list of places:', swap[p.main]); }
// Suburbs further out still find the nearest page.
for (const t of skipped.splice(0)) { const c = t.c, n = pages.map((p) => { const x = old.find((o) => o.id === p.main); return { p, d: km(c.lat, c.lon, x.lat, x.lon) }; }).sort((a, b) => a.d - b.d)[0]; if (n.d <= 48) n.p.also.push([c.name, c.state]); else skipped.push(`${c.name} ${c.state} ${c.pop}`); }
console.log(pages.length, 'pages;', skipped.length, 'without station:', skipped.slice(0, 60).join('; '));
// Older neighbours for the winters before the main station began
const out = [], NOW = 2026;
for (const p of pages) {
  const m = rows(p.main), have = new Set(m.filter((w) => w.known >= 90 && w.y < NOW).map((w) => w.y)), a = meta.get(p.main), pos = old.find((x) => x.id === p.main), first = Math.min(...have, NOW), parts = [[p.main, a.name, 0]];
  const near = old.filter((x) => x.id !== p.main && x.from < Math.max(first, 1950) && x.to - x.from >= 10).map((x) => ({ ...x, d: km(pos.lat, pos.lon, x.lat, x.lon), dh: Math.abs(meta.get(x.id).el - a.el) })).filter((x) => x.d <= 25 && x.dh <= 100);
  const cand = near.map((x) => ({ ...x, years: rows(x.id).filter((w) => w.known >= 90 && w.y < NOW).map((w) => w.y) }));
  if (have.size < 120) for (let i = 0; i < 3; i++) { // each neighbour must add at least eight winters that nobody better has
    const best = cand.map((x) => ({ ...x, gain: x.years.filter((y) => !have.has(y)).length })).filter((x) => x.gain >= 8).sort((x, y) => y.gain - y.d / 2 - (x.gain - x.d / 2))[0]; if (!best) break;
    for (const y of best.years) have.add(y); parts.push([best.id, meta.get(best.id).name, Math.round(best.d)]);
  }
  const name = rename[p.name] || p.name, w = m.filter((w) => w.y < NOW && w.last != null).at(-1);
  out.push({ slug: slugify(`${name} ${p.state}`), name, state: p.state, pop: p.pop, lat: +p.lat.toFixed(3), lon: +p.lon.toFixed(3), at: [+pos.lat.toFixed(4), +pos.lon.toFixed(4)], km: Math.round(km(p.lat, p.lon, pos.lat, pos.lon)), el: Math.round(a.el), parts, also: p.also.filter(([n, s]) => !(s === 'NY' && hoods.test(n)) && !/^(North|South|East|West) /.test(n) || n === 'West Palm Beach').map(([n, s]) => [rename[n] || n, s]), n: have.size, first: Math.min(...have), risk: risk(p.main), last: w?.y });
}
out.sort((a, b) => b.pop - a.pop); writeFileSync(new URL('../data/us.json', import.meta.url), '[\n' + out.map(({ n, first, risk, last, ...c }) => JSON.stringify(c)).join(',\n') + '\n]\n'); writeFileSync(`${dir}/us-all.json`, JSON.stringify(out));
const st = {}; for (const c of out) st[c.state] = (st[c.state] || 0) + 1; console.log(Object.keys(st).length, 'states', JSON.stringify(st));
if (lost.size) { writeFileSync(`${dir}/ids.txt`, [...lost].join('\n') + '\n'); console.log(lost.size, 'stations still to fetch, see ids.txt, then run again'); }
