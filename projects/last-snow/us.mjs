// United States: NOAA's daily archive (GHCN-Daily, public domain) for everything up to about three days ago,
// and the daily climate reports of the National Weather Service, collected by Iowa State University, for the last days.
import { gunzipSync } from 'node:zlib';
import { spawn } from 'node:child_process';
import { createInterface } from 'node:readline';
import { setDefaultAutoSelectFamilyAttemptTimeout } from 'node:net';
import { winterOf, offset, dayAt, km } from './snow.mjs';
export const BUCKET = 'https://noaa-ghcn-pds.s3.amazonaws.com', REPORTS = 'https://mesonet.agron.iastate.edu/geojson/cli.py?dt=', YEARS = 'https://mesonet.agron.iastate.edu/json/cli.py?station=';
const KEEP = new Set(['SNOW', 'SNWD', 'TMIN', 'PRCP']);

/** Adds one line of the archive (station,date,element,value,measurement flag,quality flag,source,time) to a store: Map winter -> raw days.
 *  Values that failed NOAA's own quality check are ignored. */
export function add(store, line) {
  const p = line.split(','); if (p.length < 7 || !KEEP.has(p[2]) || p[5]) return;
  const d = `${p[1].slice(0, 4)}-${p[1].slice(4, 6)}-${p[1].slice(6)}`, y = winterOf(d);
  let w = store.get(y); if (!w) store.set(y, w = []);
  const r = (w[offset(d)] ||= {}); r[p[2]] = Number(p[3]); if (p[4]) r[`${p[2]}_`] = p[4];
}
/** Raw values to the shape snow.mjs expects. SNOW and SNWD come in mm, TMIN and PRCP in tenths. T = trace, P = missing, presumed zero.
 *  Without a snow reading we still know the answer when the night stayed above 5 C or no drop fell.
 *  Some observers wrote hail down as snow: no snow fell on a day whose coldest moment was above 5 C. */
export function day(r) {
  if (!r) return undefined;
  const mm = r.SNOW_ === 'P' ? null : r.SNOW ?? null, n = r.TMIN === undefined ? null : r.TMIN / 10, warm = n !== null && n > 5;
  const k = mm !== null || (n !== null && n >= 5) || (r.PRCP === 0 && !r.PRCP_);
  return { s: mm === null ? null : warm ? 0 : Math.round(mm / 2.54), t: mm !== null && !warm && (mm > 0 || r.SNOW_ === 'T'), d: r.SNWD === undefined || r.SNWD_ === 'P' ? null : Math.round(r.SNWD / 25.4), n, k, r: !k && (n === null || n <= 3) };
}
export const read = (store) => new Map([...store].map(([y, raw]) => [y, raw.map(day)]));

/** Whole history of one station. */
export async function station(id) {
  for (let i = 0; ; i++) try {
    const r = await fetch(`${BUCKET}/csv.gz/by_station/${id}.csv.gz`, { signal: AbortSignal.timeout(120000) }); if (!r.ok) throw new Error(`${id}: ${r.status}`);
    const store = new Map(); for (const l of gunzipSync(Buffer.from(await r.arrayBuffer())).toString('latin1').split('\n')) if (/,(SNOW|SNWD|TMIN|PRCP),/.test(l)) add(store, l);
    return store;
  } catch (e) { if (i >= 3) throw e; await new Promise((s) => setTimeout(s, 2000 * 3 ** i)); }
}
/** All readings since `from` for the stations in `ids`: Map id -> store. NOAA rewrites one file per calendar year every night. */
export async function since(from, today, ids) {
  const out = new Map(ids.map((id) => [id, new Map()]));
  for (let y = Number(from.slice(0, 4)); y <= Number(today.slice(0, 4)); y++) {
    const url = `${BUCKET}/csv.gz/by_year/${y}.csv.gz`;
    if (y === Number(today.slice(0, 4)) && today.slice(5) < '01-12' && !(await fetch(url, { method: 'HEAD' })).ok) continue; // the new year's file appears a few days late
    const p = spawn('bash', ['-c', 'set -o pipefail; curl -sSf --retry 4 --retry-delay 5 "$1" | gzip -dc | LC_ALL=C grep -E "^US[WC].{8},[0-9]{8},(SNOW|SNWD|TMIN|PRCP),"', 'x', url], { stdio: ['ignore', 'pipe', 'inherit'] });
    const done = new Promise((ok, no) => p.on('close', (c) => (c === 0 ? ok() : no(new Error(`${url}: ended with ${c}`)))));
    const min = from.replace(/-/g, ''); for await (const l of createInterface({ input: p.stdout })) { const s = out.get(l.slice(0, 11)); if (s && l.slice(12, 20) >= min) add(s, l); }
    await done;
  }
  return out;
}
/** One day of climate reports: [{lat, lon, raw}] with raw in the archive's units. */
export function reports(json) {
  const num = (v) => (v === 'M' || v === null || v === undefined || v === '' ? null : v === 'T' ? 'T' : Number.isFinite(Number(v)) ? Number(v) : null), out = [];
  for (const f of json.features || []) {
    const p = f.properties, r = {}, put = (k, v, to) => { v = num(v); if (v === 'T') { r[k] = 0; r[`${k}_`] = 'T'; } else if (v !== null && v >= 0) r[k] = to(v); };
    put('SNOW', p.snow, (v) => Math.round(v * 25.4)); put('SNWD', p.snowdepth, (v) => Math.round(v * 25.4)); put('PRCP', p.precip, (v) => Math.round(v * 254));
    if (typeof num(p.low) === 'number') r.TMIN = Math.round((p.low - 32) / 0.18);
    if (Object.keys(r).length) out.push({ lat: f.geometry.coordinates[1], lon: f.geometry.coordinates[0], code: p.station, raw: r });
  }
  return out;
}
/** Fills only what the archive does not have. Returns the snow reading taken from the report as an entry of the book (see below), else null. */
export function fill(store, date, list, at) {
  const r = list.map((x) => ({ ...x, d: km(at[0], at[1], x.lat, x.lon) })).filter((x) => x.d <= 5).sort((a, b) => a.d - b.d)[0]; if (!r) return null;
  const y = winterOf(date), o = offset(date); if (!store.has(y)) store.set(y, []); const day = (store.get(y)[o] ||= {}); let used = false;
  for (const k of KEEP) if ((day[k] === undefined || day[`${k}_`] === 'P') && r.raw[k] !== undefined) { day[k] = r.raw[k]; delete day[`${k}_`]; if (r.raw[`${k}_`]) day[`${k}_`] = r.raw[`${k}_`]; used ||= k === 'SNOW'; }
  return used ? [r.raw.SNOW_ === 'T' ? -1 : Math.round(r.raw.SNOW / 2.54), r.raw.SNWD === undefined ? null : Math.round(r.raw.SNWD / 25.4)] : null;
}

// Since the 1990s many southern airports leave the snow column of the archive empty, even on days with snow. The weather service's own
// daily reports have the number. A book keeps those readings: {station: {day: [tenths of an inch, -1 for flakes, inches on the ground]}}.
const lacks = (r) => r?.SNOW === undefined || r.SNOW_ === 'P';
/** Cold days that were not dry and have no snow reading. */
export const gaps = (store) => [...store].flatMap(([y, raw]) => { const l = []; raw.forEach((r, o) => { if (day(r)?.r) l.push(dayAt(y, o)); }); return l; });
/** One report as an entry of the book, null where it has no usable snow reading. More than 60 inches of snow from one inch of water is a typing error. */
export function entry(p) {
  const n = (v) => (v === 'T' ? 'T' : v === 'M' || v === '' || v == null || !Number.isFinite(Number(v)) || Number(v) < 0 ? null : Number(v)), snow = n(p.snow), wet = n(p.precip), depth = n(p.snowdepth);
  if (snow === null || (typeof snow === 'number' && snow > 0 && (Number(p.low) > 41 || (wet !== null && snow > (wet === 'T' ? 0 : wet) * 60 + 0.5)))) return null;
  return [snow === 'T' ? -1 : Math.round(snow * 10), depth === 'T' ? 0 : depth === null ? null : Math.round(depth)];
}
/** Puts the readings of the book into the gaps of a station's store, and behind its end. */
export function merge(store, days = {}) {
  for (const [d, [s, g]] of Object.entries(days)) { const y = winterOf(d), o = offset(d); if (!store.has(y)) store.set(y, []); const r = (store.get(y)[o] ||= {}); if (!lacks(r)) continue; r.SNOW = s > 0 ? Math.round(s * 2.54) : 0; delete r.SNOW_; if (s < 0) r.SNOW_ = 'T'; if (g !== null && (r.SNWD === undefined || r.SNWD_ === 'P')) { r.SNWD = Math.round(g * 25.4); delete r.SNWD_; } }
  return store;
}
/** Keeps only what the archive lacks and needs: days it has not reached yet, and gaps. */
export const prune = (store, days = {}) => Object.fromEntries(Object.entries(days).filter(([d]) => { const r = store.get(winterOf(d))?.[offset(d)]; return !r || (lacks(r) && day(r).r); }));
setDefaultAutoSelectFamilyAttemptTimeout(5000); // Node gives a far-off server only a quarter of a second to answer otherwise
export const json = async (url) => { for (let i = 0; ; i++) try { const r = await fetch(url, { signal: AbortSignal.timeout(90000), headers: { 'user-agent': 'last-snow-site/1.0' } }); if (!r.ok) throw new Error(`${r.status}`); return await r.json(); } catch (e) { if (i >= 4) throw new Error(`${e.cause?.code || e.message} ${url.split('?')[1]}`); await new Promise((s) => setTimeout(s, 3000 * 2 ** i)); } };
/** Asks the reports for every gap of the closed years, once: book.asked holds the day up to which a station was asked. until = last day to ask for. */
export async function backfill(book, cities, until, get = json, from1 = station, stop = Date.now() + 12 * 60e3) {
  // The list of stations comes with any day's reports. The server is not always in reach, so it is remembered.
  try { for (const r of reports(await get(REPORTS + until))) (book.codes ||= {})[r.code] = [r.lat, r.lon]; } catch (e) { if (!book.codes) throw e; }
  const list = Object.entries(book.codes).map(([code, [lat, lon]]) => ({ code, lat, lon })), q = [...new Map(cities.map((x) => [x.parts[0][0], x])).values()]; let asked = 0, found = 0, failed = 0;
  await Promise.all([0].map(async () => { while (q.length && failed < 15 && Date.now() < stop) { const x = q.shift(), id = x.parts[0][0], near = list.map((r) => ({ code: r.code, d: km(x.at[0], x.at[1], r.lat, r.lon) })).filter((r) => r.d <= 5).sort((a, b) => a.d - b.d)[0]; if (!near?.code) continue;
    try { const from = book.asked[id] || '2000-12-31', need = gaps(await from1(id)).filter((d) => d > from && d <= until && !book.days[id]?.[d]), got = {};
      for (const y of new Set(need.map((d) => d.slice(0, 4)))) { asked++; if (get === json) await new Promise((s) => setTimeout(s, 400)); const r = new Map(((await get(`${YEARS}${near.code}&year=${y}`)).results || []).map((p) => [p.valid, p])); for (const d of need) if (d.startsWith(y) && r.has(d)) { const e = entry(r.get(d)); if (e) { got[d] = e; found++; } } }
      Object.assign(book.days[id] ||= {}, got); book.asked[id] = until;
    } catch (e) { failed++; console.log(`reports for ${x.slug}: ${e.message}`); } } }));
  if (!failed && !q.length) book.until = until; // otherwise the rest is asked for next time
  console.log(`daily reports: asked for ${asked} station years, ${found} missing readings found, ${failed} stations failed, ${q.length} left`); return book;
}
