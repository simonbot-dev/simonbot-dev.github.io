// The weather service's phenology: about 100 years of volunteers writing down when hazel flowers and apples ripen.
import { createInterface } from 'node:readline';
import { Readable } from 'node:stream';

export const BASE = 'https://opendata.dwd.de/climate_environment/CDC/observations_germany/phenology';
const num = (s) => (s.trim() === '' ? NaN : Number(s));

/** One line: station;year;level;plant;phase;YYYYMMDD;mark;day of year;eor. Returns null for headers, doubtful values and nonsense. */
export function row(line) {
  const c = line.split(';'); if (c.length < 8) return null;
  const [st, y, , o, p, date, mark, day] = c.map(num);
  if (!Number.isInteger(st) || !Number.isInteger(y) || !Number.isInteger(day) || mark === 5) return null;
  if (y < 1900 || y > 2200 || day < -90 || day > 400) return null;
  return { st, y, o, p, date: String(date), day };
}

/** Stations: id;name;lat;lon;height;...;state;eor */
export function stations(text) {
  const out = new Map();
  for (const l of text.split(/\r?\n/).slice(1)) { const c = l.split(';').map((x) => x.trim()); if (c.length < 11 || !/^\d+$/.test(c[0])) continue; const s = { lat: num(c[2]), lon: num(c[3]), alt: num(c[4]), land: c[10] }; if (s.lat > 46 && s.lat < 56 && s.lon > 5 && s.lon < 16) out.set(Number(c[0]), s); }
  return out;
}

/** Streams a big file and keeps the wanted plant/phase pairs as [station, year, day]. */
export async function sift(body, want) {
  const out = new Map(); let n = 0, bad = 0;
  for await (const line of createInterface({ input: body instanceof Readable ? body : Readable.fromWeb(body), crlfDelay: Infinity })) { const r = row(line); if (!r) { bad++; continue; } n++; const k = `${r.o}/${r.p}`; if (!want.has(k)) continue; if (!out.has(k)) out.set(k, []); out.get(k).push([r.st, r.y, r.day]); }
  return { out, n, bad };
}

export const median = (a) => { if (!a.length) return NaN; const s = [...a].sort((x, y) => x - y), m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
export const quant = (a, q) => { const s = [...a].sort((x, y) => x - y), i = (s.length - 1) * q, l = Math.floor(i); return s[l] + (s[Math.min(l + 1, s.length - 1)] - s[l]) * (i - l); };

/** The observers change over the decades, and a gardener in the Alps is not one at the Rhine. So every day is split into
 *  "how late this place usually is" and "how late this year was". Returns both, freed of outliers. */
export function split(obs, { minYears = 5, turns = 12 } = {}) {
  const seen = new Map(); for (const o of obs) { const k = o[0] * 10000 + o[1]; if (!seen.has(k) || seen.get(k)[2] > o[2]) seen.set(k, o); } // one report per place and year, the first
  const count = new Map(); for (const [s] of seen.values()) count.set(s, (count.get(s) || 0) + 1);
  let list = [...seen.values()].filter(([s]) => count.get(s) >= minYears); if (!list.length) return null;
  const S = new Map(), Y = new Map();
  const fit = (n) => { for (let i = 0; i < n; i++) for (const [M, a, O, b] of [[S, 0, Y, 1], [Y, 1, S, 0]]) { const sum = new Map(); for (const o of list) { const t = sum.get(o[a]) || [0, 0]; t[0] += o[2] - (O.get(o[b]) ?? 0); t[1]++; sum.set(o[a], t); } M.clear(); for (const [k, [x, c]] of sum) M.set(k, x / c); } };
  fit(3); const before = list.length; list = list.filter(([s, y, d]) => Math.abs(d - S.get(s) - Y.get(y)) <= 40); fit(turns);
  const per = new Map(); for (const [, y] of list) per.set(y, (per.get(y) || 0) + 1);
  return { S, Y, per, count, list, dropped: before - list.length };
}

/** Everything a page needs from decades of reports. now = last complete year. */
export function digest(obs, st, now) {
  const f = split(obs); if (!f) return null;
  const { S, Y, per } = f, base = [now - 9, now], old = [1961, 1990], within = (y, [a, b]) => y >= a && y <= b;
  const places = [...S].filter(([s]) => st.has(s)), mid = median(places.map(([, v]) => v)); // the typical place
  const years = [...Y].filter(([y]) => per.get(y) >= 25).sort((a, b) => a[0] - b[0]).map(([y, e]) => [y, Math.round((e + mid) * 10) / 10, per.get(y)]);
  const mean = (r) => { const v = years.filter(([y]) => within(y, r)).map((x) => x[1]); return v.length >= (r[1] - r[0] + 1) * 0.7 ? v.reduce((a, b) => a + b, 0) / v.length : null; };
  const recent = mean(base), past = mean(old), shift = recent === null ? 0 : recent - mid;
  const lands = {}; for (const [s, v] of places) (lands[st.get(s).land] ||= []).push(v);
  const cells = new Map(); for (const [s, v] of places) { const p = st.get(s), k = `${Math.round(p.lat * 2.5) / 2.5},${Math.round(p.lon * 1.6) / 1.6}`; (cells.get(k) || cells.set(k, []).get(k)).push([v, p.lat, p.lon]); }
  const avg = (a) => a.reduce((x, y) => x + y, 0) / a.length;
  const shape = (r) => { const c = {}; let n = 0; for (const [, y, d] of f.list) if (within(y, r)) { const b = Math.floor(d / 3); c[b] = (c[b] || 0) + 1; n++; } const k = Object.keys(c).map(Number).filter((b) => c[b] / n >= 0.002).sort((a, b) => a - b); return n < 1000 ? null : [k[0] * 3, ...Array.from({ length: k.at(-1) - k[0] + 1 }, (_, i) => Math.round((c[k[0] + i] || 0) / n * 1000))]; }; // thousandths per three days
  const spread = f.list.filter(([, y]) => within(y, base)).map((o) => o[2]);
  // height: a straight line through all places
  const pts = places.map(([s, v]) => [st.get(s).alt, v]).filter(([a]) => a >= 0 && a < 1500), ma = avg(pts.map((p) => p[0])), mv = avg(pts.map((p) => p[1]));
  const slope = pts.reduce((t, [a, v]) => t + (a - ma) * (v - mv), 0) / pts.reduce((t, [a]) => t + (a - ma) ** 2, 0);
  return { n: f.list.length, places: S.size, first: years[0]?.[0], last: years.at(-1)?.[0], recent: recent && Math.round(recent * 10) / 10, past: past && Math.round(past * 10) / 10,
    early: spread.length > 100 ? Math.round(quant(spread, 0.1)) : null, late: spread.length > 100 ? Math.round(quant(spread, 0.9)) : null,
    shape: shape(base), before: shape(old), years, lands: Object.fromEntries(Object.entries(lands).filter(([l, v]) => l && v.length >= 8).map(([l, v]) => [l, [Math.round(median(v) + shift), v.length]])),
    cells: [...cells.values()].filter((v) => v.length >= 2).map((v) => [Math.round(avg(v.map((x) => x[1])) * 100) / 100, Math.round(avg(v.map((x) => x[2])) * 100) / 100, Math.round(median(v.map((x) => x[0])) + shift)]),
    per100: Math.round(slope * 1000) / 10, dropped: f.dropped };
}

/** How the reports of a season usually come in: share of all reports that were in by each day, mean of the last seasons. */
export function curve(obs, seasons) {
  const by = new Map(); for (const [s, y, d] of obs) { if (!seasons.includes(y)) continue; const m = by.get(y) || by.set(y, new Map()).get(y); if (!m.has(s) || m.get(s) > d) m.set(s, d); }
  const all = [...by.values()].filter((m) => m.size >= 60).map((m) => [...m.values()].sort((a, b) => a - b)); if (all.length < 5) return null;
  const lo = Math.min(...all.map((a) => a[0])), hi = Math.max(...all.map((a) => a.at(-1))), out = []; let from = null;
  for (let d = lo; d <= hi; d++) { const v = all.reduce((t, a) => { let n = 0; while (n < a.length && a[n] <= d) n++; return t + n / a.length; }, 0) / all.length; if (v < 0.002) continue; if (from === null) from = d; out.push(Math.round(v * 1000)); if (v > 0.997) break; }
  return { from, share: out };
}
/** The season a day belongs to: the reference year whose usual date lies nearest. */
export function seasonOf(today, usual) { const y = Number(today.slice(0, 4)), at = (yy) => Date.UTC(yy, 0, 1) + (usual - 1) * 864e5, t = Date.parse(today); return [y - 1, y, y + 1].sort((a, b) => Math.abs(t - at(a)) - Math.abs(t - at(b)))[0]; }
export const doy = (date, year) => Math.round((Date.parse(date) - Date.UTC(year, 0, 1)) / 864e5) + 1;
