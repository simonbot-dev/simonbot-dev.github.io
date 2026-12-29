// Small calculations, tested in test/.
/** How much water in the frame turned into land: median share of water in the first three pictures against the last three. Positive = new land. */
export function newLand(pics, km) {
  const w = pics.map((p) => p.water); if (w.length < 6) return null; const mid = (a) => [...a].sort((x, y) => x - y)[Math.floor(a.length / 2)], spread = (a) => Math.max(...a) - Math.min(...a);
  const a = w.slice(0, 3), b = w.slice(-3), d = mid(a) - mid(b); return { from: pics[0].d.slice(0, 4), km2: Math.abs(d) < Math.max(0.8, (spread(a) + spread(b)) / 2) ? 0 : Math.round(d / 100 * km * km * 10) / 10 };
}
/** Round length for the scale bar, about a fifth of the frame. */
export const scale = (km) => [0.5, 1, 2, 5, 10].reduce((a, b) => (Math.abs(b - km / 5) < Math.abs(a - km / 5) ? b : a));
export const spot = (la, lo) => `${Math.abs(la).toFixed(4)}° ${la < 0 ? 'S' : 'N'}, ${Math.abs(lo).toFixed(4)}° ${lo < 0 ? 'W' : 'E'}`;
/** Dates on a true time axis from the first to the last picture, in percent. Every year gets one label where there is room. */
export function axis(days) {
  const t = days.map((d) => Date.parse(d)), a = t[0], z = t.at(-1), all = days.map((d, i) => ({ d, at: Math.round((t[i] - a) / (z - a || 1) * 1000) / 10 })); let last = -99, y = '';
  return all.map((p) => { const yy = p.d.slice(0, 4), ok = yy !== y && p.at - last >= 11.4; if (ok) { last = p.at; y = yy; } return { ...p, label: ok ? yy : '' }; });
}
