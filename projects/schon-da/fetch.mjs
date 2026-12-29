// Three looks: the day's reports from the weather service (every run), the long record (when it is renewed), sightings of animals (once a month).
// Each look that fails leaves its file as it was; the site then shows yesterday's state and says so.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { BASE, curve, digest, doy, median, seasonOf, sift, stations } from './dwd.mjs';
import { MORE, PLANTS, WANT, WANT_DAILY } from './plants.mjs';
import { ANIMALS, LANDS, groupOf, LATE } from './animals.mjs';
import { all, days, get as gbif, taxon } from './gbif.mjs';
import { season } from './season.mjs';

const D = new URL('./data/', import.meta.url).pathname, today = process.env.TODAY || new Date().toISOString().slice(0, 10), T = Date.now(), el = () => `${Math.round((Date.now() - T) / 1000)} s`;
mkdirSync(D, { recursive: true });
const load = (f) => (existsSync(D + f) ? JSON.parse(readFileSync(D + f, 'utf8')) : null), save = (f, x) => writeFileSync(D + f, JSON.stringify(x) + '\n'), age = (d) => (d ? (Date.parse(today) - Date.parse(d)) / 864e5 : Infinity);
const http = async (u) => { for (let i = 0; ; i++) { const r = await fetch(u, { signal: AbortSignal.timeout(240e3) }).catch((e) => ({ status: e.name })); if (r.ok) return r; if (i > 2) throw new Error(`${r.status} ${u}`); await new Promise((r2) => setTimeout(r2, 5000 * (i + 1))); } };
const text = async (u) => new TextDecoder('latin1').decode(await (await http(u)).arrayBuffer());
const list = async (d) => [...(await text(`${BASE}/${d}/`)).matchAll(/href="(PH_(?:Jahres|Sofort)melder_[^"]+_(?:hist|akt)\.txt)"/g)].map((m) => `${d}/${m[1]}`);
const newest = (l) => { const best = {}; for (const f of l) { const m = f.match(/^(.*)_(\d{4})_(\d{4})_hist\.txt$/); if (m && (!best[m[1]] || m[3] > best[m[1]][0])) best[m[1]] = [m[3], f]; } return Object.values(best).map((x) => x[1]); };
const KINDS = ['wild', 'fruit', 'crops'];
async function read(files, want) { const out = new Map(), q = [...files]; let n = 0; await Promise.all([0, 1, 2].map(async () => { for (let f; (f = q.shift());) { const s = await sift((await http(`${BASE}/${f}`)).body, want); n += s.n; for (const [k, v] of s.out) { if (!out.has(k)) out.set(k, []); const a = out.get(k); for (const o of v) a.push(o); } } })); return { out, n }; }
const join = (maps, keys) => { const a = []; for (const m of maps) for (const k of keys) for (const o of m.get(k) || []) a.push(o); return a; };

// 1. the long record
const old = load('plants.json');
async function record() {
  const hist = [], recent = [], dh = [], dr = []; for (const k of KINDS) { hist.push(...newest(await list(`annual_reporters/${k}/historical`))); recent.push(...await list(`annual_reporters/${k}/recent`)); dh.push(...newest(await list(`immediate_reporters/${k}/historical`))); dr.push(...await list(`immediate_reporters/${k}/recent`)); }
  const sign = [...hist, ...dh].map((f) => f.match(/_(\d{4})_hist/)[1]).join('');
  if (old && old.sign === sign && age(old.day) < 85) return;
  const st = stations(await text('https://opendata.dwd.de/climate_environment/CDC/help/PH_Beschreibung_Phaenologie_Stationen_Jahresmelder.txt')); if (st.size < 5000) throw new Error(`only ${st.size} stations`);
  const [h, r, dd, de] = [await read(hist, WANT), await read(recent, WANT), await read(dh, WANT_DAILY), await read(dr, WANT_DAILY)]; console.log(`${h.n + r.n} yearly and ${dd.n + de.n} daily reports read, ${el()}`);
  const defs = {}; for (const [k, n] of [['wild', 'Wildwachsende_Pflanze'], ['fruit', 'Obst'], ['crops', 'Landwirtschaft_Kulturpflanze']]) for (const l of (await text(`${BASE}/annual_reporters/${k}/recent/PH_Beschreibung_Phasendefinition_Jahresmelder_${n}.txt`)).split('\n')) { const c = l.split(';').map((x) => x.trim().replace(/\s+/g, ' ')); if (c[4]) defs[`${c[0]}/${c[2]}`] ||= c[4]; }
  const year = Number(today.slice(0, 4)), out = {};
  for (const p of PLANTS) {
    const obs = join([h.out, r.out], p.keys), per = {}; for (const [, y] of obs) per[y] = (per[y] || 0) + 1;
    const now = Math.max(...Object.keys(per).map(Number).filter((y) => per[y] >= Math.min(200, (per[y - 1] || 0) * 0.45))); // the last year with enough reports in
    const d = digest(obs, st, Math.min(now, year)); if (!d || !d.recent) { console.log(`::warning::${p.slug}: no usable record`); continue; }
    for (const [k, keys] of Object.entries(MORE[p.slug] || {})) { const x = digest(join([h.out, r.out], keys), st, Math.min(now, year)); d[k] = x?.recent || null; }
    const o = join([dd.out, de.out], [p.net]), seen = {}; for (const [s, y] of o) (seen[y] ||= new Set()).add(s); const done = Object.keys(seen).map(Number).filter((y) => y < seasonOf(today, d.recent)).sort((a, b) => b - a);
    const c = done[0] >= year - 1 ? curve(o, done.slice(0, 10)) : null; if (c && seen[done[0]].size >= 100) d.daily = { ...c, expect: Math.round(median(done.slice(0, 3).map((y) => seen[y].size))) };
    out[p.slug] = { ...d, def: defs[p.keys.at(-1)] || defs[p.keys[0]] || '' };
  }
  if (Object.keys(out).length < PLANTS.length - 4) throw new Error(`only ${Object.keys(out).length} of ${PLANTS.length} plants`);
  save('plants.json', { day: today, sign, reports: h.n + r.n, places: st.size, events: out }); console.log(`record: ${Object.keys(out).length} events, ${el()}`);
}
try { await record(); } catch (e) { if (!old) throw e; console.log(`::warning::long record not renewed: ${e.message}`); }

// 2. today's reports
const P = load('plants.json').events;
async function news() {
  const files = []; for (const k of KINDS) files.push(...await list(`immediate_reporters/${k}/recent`)); const { out, n } = await read(files, WANT_DAILY); if (n < 20000) throw new Error(`only ${n} daily reports`);
  const st = stations(await text('https://opendata.dwd.de/climate_environment/CDC/help/PH_Beschreibung_Phaenologie_Stationen_Sofortmelder.txt')), ev = {}; let last = '';
  for (const p of PLANTS) { const d = P[p.slug]; if (!d?.daily) continue; const y = seasonOf(today, d.recent), pick = (yy) => { const m = new Map(); for (const [s, a, x] of out.get(p.net) || []) if (a === yy && (!m.has(s) || m.get(s)[0] > x)) m.set(s, [x, s]); return [...m.values()].sort((a, b) => a[0] - b[0]); };
    const cur = pick(y).filter(([x]) => x <= doy(today, y) && Math.abs(x - d.recent) < 80), lands = {}; for (const [, s] of cur) { const l = st.get(s)?.land; if (l) lands[l] = (lands[l] || 0) + 1; }
    const half = Math.ceil(d.daily.expect / 2); ev[p.slug] = { y, n: cur.length, first: cur[0]?.[0] ?? null, last: cur.at(-1)?.[0] ?? null, mid: cur.length >= half ? cur[half - 1][0] : null, days: cur.map((x) => x[0]), lands };
    if (cur.length) { const t = new Date(Date.UTC(y, 0, cur.at(-1)[0])).toISOString().slice(0, 10); if (t > last) last = t; } }
  save('now.json', { checked: today, last, reports: n, events: ev }); console.log(`today: ${Object.values(ev).filter((e) => e.n).length} events with reports, newest of ${last}, ${el()}`);
}
try { await news(); } catch (e) { if (!existsSync(D + 'now.json')) throw e; console.log(`::warning::no fresh reports: ${e.message}`); }

// 3. animals
const zoo = load('animals.json');
async function animals() {
  if (zoo && age(zoo.day) < 27) return;
  for (const l of [2, 13, 14, 16]) { const r = await gbif(`occurrence/search?country=DE&limit=0&gadmGid=DEU.${l}_1&facet=stateProvince&facetLimit=1`), n = r.facets?.[0]?.counts?.[0]?.name; if (n !== LANDS[l - 1] && !(l === 2 && n === 'Bavaria')) throw new Error(`region ${l} is now ${n}`); }
  const y = Number(today.slice(0, 4)), last = today.slice(5) > '03-01' ? y : y - 1, from = last - 11, raw = {}, jobs = [];
  for (const [id, sci] of [['Aves', 'Aves'], ['Insecta', 'Insecta']].concat(ANIMALS.map((a) => [a.slug, a.sci]))) { const k = await taxon(sci), o = raw[id] = { key: k, all: null, years: {}, lands: {} }; jobs.push(async () => { o.all = await days(k, { years: `${from},${last}` }); }); for (let i = from; i <= last; i++) jobs.push(async () => { o.years[i] = await days(k, { years: `${i}` }); }); if (id !== 'bienenfresser' && id !== 'wiedehopf') LANDS.forEach((l, i) => jobs.push(async () => { o.lands[l] = await days(k, { years: `${from},${last}`, land: i + 1 }); })); }
  await all(jobs); const out = {}; for (const a of ANIMALS) { const s = season(raw[a.slug], raw[groupOf(a)], a.kind, LATE.has(a.slug)); if (s) out[a.slug] = { ...s, key: raw[a.slug].key }; else console.log(`::warning::${a.slug}: too few sightings`); }
  if (Object.keys(out).length < ANIMALS.length * 0.85) throw new Error(`only ${Object.keys(out).length} animals`);
  save('animals.json', { day: today, from, to: last, animals: out }); console.log(`animals: ${Object.keys(out).length}, ${jobs.length} questions, ${el()}`);
}
if (process.env.ONLY !== 'plants') try { await animals(); } catch (e) { if (!zoo) throw e; console.log(`::warning::animals not renewed: ${e.message}`); }
