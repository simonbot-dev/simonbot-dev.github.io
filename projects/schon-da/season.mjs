// When is an animal here? Works on counts of sightings per day of the year.
// Birds: people report far more in May than in January, so each day is measured as the animal's share of all bird sightings.
// Others: they are only reported while they are about, so the sightings themselves show the season.
const N = 365, sum = (a) => a.reduce((x, y) => x + y, 0);
export const year365 = (a) => { const b = a.slice(0, 365); b[364] += a[365] || 0; return b; };
export const smooth = (a, w) => a.map((_, i) => { let s = 0; for (let j = -w; j <= w; j++) s += a[(i + j + N) % N]; return s / (2 * w + 1); });
/** 1 January collects records that only know the year. */
export const clean = (a) => { const b = year365(a), m = (b[1] + b[2] + b[3]) / 3; if (b[0] > 2 * m) b[0] = Math.round(m); return b; };

/** The big garden bird count in mid-May adds very many garden birds in a few days. For birds that arrive just then and live elsewhere it is taken out. */
export const steady = (a) => a.map((x, i) => { const w = Array.from({ length: 43 }, (_, j) => a[(i + j - 21 + N) % N]).sort((p, q) => p - q); return Math.min(x, w[21] * 1.15); });
export function share(own, group, w = 4, late = false) { const o = smooth(clean(own), w), g = smooth(late ? steady(clean(group)) : clean(group), w); return o.map((x, i) => (g[i] > 3 ? x / g[i] : 0)); }
/** Height of the season: the mean of the best 30 days, so that one odd day decides nothing. */
export const plateau = (r) => sum([...r].sort((a, b) => b - a).slice(0, 30)) / 30;
/** First day (from `from` on, walking `dir`) that reaches part of the plateau and holds it for a week. */
function cross(r, level, from, dir) { for (let k = 0; k < N; k++) { const i = (from + dir * k + N * 2) % N; let ok = true; for (let j = 0; j < 7; j++) if (r[(i + dir * j + N * 2) % N] < level) { ok = false; break; } if (ok) return i; } return null; }
const quiet = (r) => { const s = smooth(r, 15); return s.indexOf(Math.min(...s)); };
const quantiles = (a, qs, start = 0) => { const t = sum(a); let c = 0, k = 0; const out = []; for (let j = 0; j < N && k < qs.length; j++) { c += a[(start + j) % N]; while (k < qs.length && c >= qs[k] * t) { out.push((start + j) % N); k++; } } return out; };

/** Counting weekends in June, August and January flood the portals for a few days. This takes such short floods out and leaves the season itself. */
export function calm(own, group) { const o = clean(own); if (!group) return o; const g = clean(group), near = smooth(g, 3), wide = smooth(g, 17); return o.map((x, i) => (near[i] > 0 ? x * Math.min(1.5, wide[i] / near[i]) : x)); }
/** Median day of the sightings around the high season, for a year or a state. */
function around(a, peak, reach = 45) { const from = (peak - reach + N) % N, w = Array.from({ length: 2 * reach + 1 }, (_, i) => a[(from + i) % N]), t = sum(w); let c = 0; for (let i = 0; i < w.length; i++) { c += w[i]; if (c >= t / 2) return t >= 100 ? (from + i) % N : null; } return null; }
const far = (a, b) => { const d = Math.abs(a - b) % N; return Math.min(d, N - d); };

/** raw: {all, years: {y: 366 numbers}, lands: {name: 366 numbers}}, group: the same for all birds or all insects. Days are 1 to 365. */
export function season(raw, group, kind, late) {
  const n = sum(raw.all); if (n < 1200) return null;
  const bird = kind !== 'flug', d = (i) => (i === null || i === undefined ? null : i + 1), top = (x) => { const s = smooth(x, 7); return s.indexOf(Math.max(...s)); };
  let r;
  if (bird) r = share(raw.all, group.all, 4, late);
  else { // every year counts the same, so that one campaign does not decide
    const ys = Object.entries(raw.years).filter(([, a]) => sum(a) >= 60).map(([y, a]) => { const c = calm(a, group?.years[y]), t = sum(c); return c.map((x) => x / t); }); r = ys.length >= 5 ? ys[0].map((_, i) => sum(ys.map((c) => c[i])) / ys.length * n) : calm(raw.all, group?.all);
  }
  const low = quiet(r), P = plateau(r), peak = top(r), view = bird ? r : smooth(r, 4), out = { n, kind, peak: d(peak), low: d(low), band: [] };
  for (let i = 0; i < N; i += 5) out.band.push(Math.round(sum(view.slice(i, i + 5)) / 5 / Math.max(...view) * 100));
  out.lowest = Math.round(Math.min(...smooth(r, 10)) / P * 100); // 0: truly away, 30: some always stay
  const start = kind === 'sommer' && (low < 14 || low > 250) ? 14 : low, back = (low + N - 1) % N; // storks and wagtails that stay in winter must not count as arrivals
  const arrive = (x, h, part) => d(cross(x, h * part, start, 1));
  if (bird) Object.assign(out, { first: arrive(r, P, 0.08), here: arrive(r, P, 0.5), going: d(cross(r, P * 0.5, back, -1)), gone: d(cross(r, P * 0.08, back, -1)) });
  else { const [first, here, mid, going, gone] = quantiles(r, [0.03, 0.15, 0.5, 0.85, 0.97], low); Object.assign(out, { first: d(first), here: d(here), mid: d(mid), going: d(going), gone: d(gone) }); }
  if (kind === 'zug') out.waves = waves(r, P);
  const main = kind === 'zug' ? out.waves[1].top : bird ? out.here : d(peak);
  const one = (a, g) => { if (!bird) return d(around(calm(a, g), peak)); const x = share(a, g, 5, late); return kind === 'zug' ? waves(x, P)[1].top : arrive(x, plateau(x), 0.5); }, ok = (x) => x !== null && far(x, main) <= 25;
  out.years = Object.entries(raw.years).filter(([, a]) => sum(a) >= (bird ? 800 : 200)).map(([y, a]) => [Number(y), one(a, group?.years[y]), sum(a)]).filter(([, x]) => ok(x));
  out.lands = Object.fromEntries(Object.entries(raw.lands || {}).filter(([, a]) => sum(a) >= (bird ? 700 : 200)).map(([l, a]) => [l, [one(a, group?.lands[l]), sum(a)]]).filter(([, v]) => ok(v[0])));
  if (out.years.length < 6) out.years = []; if (Object.keys(out.lands).length < 5) out.lands = {};
  return out;
}
/** Two passages a year: the peaks of spring and autumn and how long each lasts. */
export function waves(r, P) { return [[20, 150], [220, 350]].map(([a, b]) => { const s = smooth(r, 3); let top = a; for (let i = a; i < b; i++) if (s[i] > s[top]) top = i; let x = top, y = top; while (x > a - 20 && s[(x + N) % N] > s[top] / 2) x--; while (y < b + 20 && s[y % N] > s[top] / 2) y++; return { from: x + 2, top: top + 1, to: y, high: Math.round(s[top] / P * 100) }; }); }
