// Run once by hand: outlines for the two maps (US states from the Census Bureau via us-atlas, Germany's Bundesländer built from country borders via world-atlas).
// Usage: node projects/last-snow/tools/maps.mjs <folder with node_modules>  ->  data/maps.json, and x,y of every US city into data/us.json
import { readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
const need = createRequire(`${process.argv[2]}/x.js`), topo = need('topojson-client'), simp = need('topojson-simplify'), geo = await import(need.resolve('d3-geo').replace(/dist.*$/, 'src/index.js')).catch(() => need('d3-geo'));
const at = new URL('../data/', import.meta.url).pathname, read = (f) => JSON.parse(readFileSync(f, 'utf8'));
const round = (d) => d.replace(/-?\d+\.\d+/g, (n) => String(Math.round(n * 10) / 10));
let t = simp.presimplify(read(need.resolve('us-atlas/states-albers-10m.json'))); t = simp.simplify(t, 6); t = simp.filter(t, simp.filterWeight(t, 12));
const flat = geo.geoPath(); // the file is already projected
const us = { w: 975, h: 610, land: round(flat(topo.feature(t, t.objects.nation))), lines: round(flat(topo.mesh(t, t.objects.states, (a, b) => a !== b))) };
const p = geo.geoAlbersUsa().scale(1300).translate([487.5, 305]), cities = read(`${at}us.json`);
for (const c of cities) { const q = p([c.lon, c.lat]); if (!q) { console.log('off the map', c.name); continue; } c.xy = q.map((v) => Math.round(v * 10) / 10); }
writeFileSync(`${at}us.json`, '[\n' + cities.map((c) => JSON.stringify(c)).join(',\n') + '\n]\n');
const w = read(need.resolve('world-atlas/countries-10m.json')), germany = topo.feature(w, w.objects.countries).features.find((f) => f.id === '276');
const m = geo.geoMercator().fitSize([420, 560], germany), k = { scale: m.scale(), translate: m.translate() };
let g = simp.presimplify(w); g = simp.simplify(g, 0.0008); const de = { w: 420, h: 560, ...k, land: round(geo.geoPath(m)(topo.feature(g, g.objects.countries).features.find((f) => f.id === '276'))) };
writeFileSync(`${at}maps.json`, JSON.stringify({ us, de }) + '\n'); console.log(us.land.length, us.lines.length, de.land.length);
