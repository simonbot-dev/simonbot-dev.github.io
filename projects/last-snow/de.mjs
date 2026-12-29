// Germany: daily climate readings of the Deutscher Wetterdienst (DWD, CC BY 4.0), opened from its zip files. Semicolon separated, -999 = no value.
// historical/ holds everything up to the end of a year, recent/ the last 500 days up to yesterday.
import { inflateRawSync, gunzipSync } from 'node:zlib';
import { readFileSync, existsSync } from 'node:fs';
import { winterOf, offset } from './snow.mjs';
export const CDC = 'https://opendata.dwd.de/climate_environment/CDC/observations_germany/climate/daily';

/** Smallest zip reader that does the job: finds the one member whose name fits and returns its text. */
export function unzip(buf, name) {
  let e = buf.length - 22; while (e >= 0 && buf.readUInt32LE(e) !== 0x06054b50) e--; if (e < 0) throw new Error('not a zip file');
  for (let i = 0, p = buf.readUInt32LE(e + 16); i < buf.readUInt16LE(e + 10); i++) {
    const n = buf.readUInt16LE(p + 28), file = buf.toString('latin1', p + 46, p + 46 + n);
    if (name.test(file)) {
      const at = buf.readUInt32LE(p + 42), from = at + 30 + buf.readUInt16LE(at + 26) + buf.readUInt16LE(at + 28), raw = buf.subarray(from, from + buf.readUInt32LE(p + 20));
      return (buf.readUInt16LE(p + 10) === 8 ? inflateRawSync(raw) : raw).toString('latin1');
    }
    p += 46 + n + buf.readUInt16LE(p + 30) + buf.readUInt16LE(p + 32);
  }
  throw new Error(`nothing like ${name} in the zip file`);
}
/** Rows as objects with the wanted columns only; missing values are left out. */
export function table(text, want) {
  const [head, ...rows] = text.split('\n'), at = head.split(';').map((s) => s.trim()), day = at.indexOf('MESS_DATUM'), cols = want.map((c) => [c, at.indexOf(c)]);
  if (day < 0 || cols.some(([, i]) => i < 0)) throw new Error(`columns changed: ${head.slice(0, 200)}`);
  const out = []; for (const l of rows) { const p = l.split(';'); if (p.length <= day) continue; const r = { day: p[day].trim() }; for (const [c, i] of cols) { const v = Number(p[i]); if (p[i]?.trim() && v !== -999) r[c] = v; } out.push(r); } return out;
}

const COLS = ['RSK', 'RSKF', 'SHK_TAG', 'TNK', 'TMK'];
/** One reading to the shape snow.mjs expects. Here "snow" is snow on the ground in the morning, at least 1 cm, because that is what the DWD measures by hand or laser.
 *  t = flakes were seen: kind of precipitation 7 (snow) or 8 (snow and rain). Automatic stations also call hail solid, so a day above 4 C on average does not count.
 *  Kind 4 means unknown. Without a depth we still know the answer on days above 6 C. */
export function day(r) {
  const d = r.SHK_TAG ?? null, m = r.TMK ?? null, k = d !== null || (m !== null && m >= 6);
  return { s: d === null ? null : d >= 1 ? d : 0, t: (d !== null && d >= 1) || ((r.RSKF === 7 || r.RSKF === 8) && m !== null && m <= 4), d, n: r.TNK ?? null, k, r: !k && (m === null || m <= 1) };
}
export function store(rows) {
  // A depth that is three times what the days before and after show, and at least 30 cm, is a faulty reading.
  rows.forEach((r, i) => { const a = rows[i - 1]?.SHK_TAG, b = rows[i + 1]?.SHK_TAG; if (r.SHK_TAG >= 30 && a !== undefined && b !== undefined && r.SHK_TAG > 3 * Math.max(a, b, 5)) delete r.SHK_TAG; });
  const out = new Map(); for (const r of rows) { const d = `${r.day.slice(0, 4)}-${r.day.slice(4, 6)}-${r.day.slice(6)}`, y = winterOf(d); if (!out.has(y)) out.set(y, []); out.get(y)[offset(d)] = day(r); } return out;
}
export async function get(url) {
  for (let i = 0; ; i++) { const r = await fetch(url, { signal: AbortSignal.timeout(60000), headers: { 'user-agent': 'last-snow-site/1.0' } }).catch((e) => ({ status: e.name })); if (r.ok) return Buffer.from(await r.arrayBuffer()); if (i >= 4 || r.status === 404) throw new Error(`${url.split('/').pop()}: ${r.status}`); await new Promise((s) => setTimeout(s, 2000 * 3 ** i)); }
}
// For development without access to the DWD: SAMPLES = folder with files like KL_02667.gz (h or r, day, then the columns above)
const sample = (id, kinds) => { const f = `${process.env.SAMPLES}/KL_${id}.gz`; if (!existsSync(f)) throw new Error(`${id}: no sample`); return gunzipSync(readFileSync(f)).toString().split('\n').filter((l) => kinds.includes(l[0])).map((l) => { const p = l.split(','), r = { day: p[1] }; COLS.forEach((c, i) => { if (p[i + 2] !== '') r[c] = Number(p[i + 2]); }); return r; }); };
let names; const histories = () => (names ||= get(`${CDC}/kl/historical/`).then((b) => new Map([...b.toString().matchAll(/href="(tageswerte_KL_(\d{5})_\d+_\d+_hist\.zip)"/g)].map((m) => [m[2], m[1]]))));
const recent = async (id) => (process.env.SAMPLES ? sample(id, 'r') : table(unzip(await get(`${CDC}/kl/recent/tageswerte_KL_${id}_akt.zip`), /^produkt/), COLS));
export const api = {
  history: async (id) => { if (process.env.SAMPLES) try { return store(sample(id, 'hr')); } catch { return new Map(); } const h = (await histories()).get(id), old = h ? table(unzip(await get(`${CDC}/kl/historical/${h}`), /^produkt/), COLS) : []; return store([...old, ...(await recent(id).catch((e) => { if (h && /404/.test(e.message)) return []; throw e; }))]); },
  now: async (cities, from) => { const out = new Map(), min = from.replace(/-/g, ''), ids = new Map(cities.map((c) => [c.parts[0][0], c.slug])); let bad = 0;
    const q = [...ids]; await Promise.all(Array.from({ length: 4 }, async () => { while (q.length) { const [id, slug] = q.shift(); try { out.set(slug, { store: store((await recent(id)).filter((r) => r.day >= min)) }); } catch (e) { if (bad++ < 5) console.log(e.message); } } })); return out; },
};
