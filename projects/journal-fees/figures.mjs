// Small engraved figures: black ink, one red. Drawn at 440 x 250, so that the lettering stays readable on a phone.
import { h } from '../../kit/site.mjs';
const W = 440, H = 250, L = 46, R = 14, T = 16, B = 28;
export const nice = (max) => { const raw = max / 4, p = 10 ** Math.floor(Math.log10(raw)), step = [1, 2, 2.5, 5, 10].find((x) => x * p >= raw * 0.999) * p; return { step, top: Math.ceil(max / step - 1e-9) * step }; };
const n0 = (x) => Math.round(x).toLocaleString('en-US'), f1 = (x) => x.toFixed(1);
const frame = (label, top, step, ticks, inner) => {
  const y = (v) => T + (H - T - B) * (1 - v / top); let g = '';
  for (let v = 0; v <= top + 1e-9; v += step) g += `<path class="${v ? 'g' : 'ax'}" d="M${L} ${f1(y(v))}H${W - R}"/><text x="${L - 7}" y="${f1(y(v) + 4)}" text-anchor="end">${n0(v)}</text>`;
  for (const [x, t, minor] of ticks) g += `<path class="ax" d="M${f1(x)} ${H - B}v${minor ? 3 : 6}"/>${t ? `<text x="${f1(x)}" y="${H - 8}" text-anchor="middle">${t}</text>` : ''}`;
  return `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${h(label)}">${g}${inner}</svg>`;
};
const hit = (x, w, text) => `<rect class="hit" x="${f1(x)}" y="${T}" width="${f1(w)}" height="${H - T - B}" data-t="${h(text)}"/>`;
export const figure = (no, svg, caption, tableHtml, key = '') => `<figure>${svg}${key}<figcaption><b>Fig. ${no}.</b> ${caption}</figcaption>${tableHtml ? `<details><summary>The figure in numbers</summary>${tableHtml}</details>` : ''}</figure>`;
const T0 = (d) => Date.parse(d) / 864e5;

/** List price as steps. pts: [[date first listed, amount]], end: last day it was listed. */
export function steps(pts, end, money, label, gaps = []) {
  const y1 = +end.slice(0, 4) + 1, y0 = Math.min(+pts[0][0].slice(0, 4), y1 - 4), a = T0(`${y0}-01-01`), b = T0(`${y1}-01-01`), x = (d) => L + 8 + ((T0(d) - a) / (b - a)) * (W - L - R - 16);
  const { step, top } = nice(Math.max(...pts.map((p) => p[1])) * 1.12), y = (v) => T + (H - T - B) * (1 - v / top), every = y1 - y0 > 6 ? 2 : 1, ticks = [];
  for (let k = y0; k <= y1; k++) ticks.push([x(`${k}-01-01`), (y1 - k) % every ? '' : String(k), (y1 - k) % every > 0]);
  const d = pts.map(([t, v], i) => `${i ? 'H' : 'M'}${f1(x(t))}${i ? 'V' : ' '}${f1(y(v))}`).join('') + `H${f1(x(end))}`, last = pts.at(-1)[1];
  const marks = pts.map(([t, v], i) => { const p = x(t), q = i + 1 < pts.length ? x(pts[i + 1][0]) : x(end); return `<circle class="dot" cx="${f1(p)}" cy="${f1(y(v))}" r="3.4"/>${hit(p - 4, Math.max(10, q - p), `${money(v)}, first listed on ${t}`)}`; }).join('');
  const holes = gaps.map(([p, q]) => { const v = pts.filter((k) => k[0] <= p).at(-1)[1]; return `<path class="hole" d="M${f1(x(p))} ${f1(y(v))}H${f1(x(q))}"/>`; }).join('');
  return frame(label, top, step, ticks, `<path class="line" d="${d}"/>${holes}${marks}<text class="val" x="${f1(x(end))}" y="${f1(y(last) - 9)}" text-anchor="end">${money(last)}</text>`);
}

/** What was paid each year: a stroke for the middle 80 %, a red tick for the median, a ring for the publisher's median. */
export function paid(ys, other, label) {
  const list = Object.keys(ys).map(Number), y1 = Math.max(...list), y0 = Math.min(...list, y1 - 4), w = (W - L - R - 8) / (y1 - y0 + 1), x = (k) => L + 4 + (k - y0 + 0.5) * w;
  const { step, top } = nice(Math.max(...list.map((k) => ys[k][3])) * 1.05), y = (v) => T + (H - T - B) * (1 - v / top), t = Math.min(7, w * 0.36), every = Math.ceil((y1 - y0 + 1) / 8), ticks = [];
  for (let k = y0; k <= y1; k++) ticks.push([x(k), (y1 - k) % every ? '' : String(k), (y1 - k) % every > 0]);
  return frame(label, top, step, ticks, list.map((k) => {
    const [n, m, a, b] = ys[k], X = f1(x(k)), o = other?.[k], cap = f1(x(k) - t / 2);
    return `<path class="range" d="M${X} ${f1(y(a))}V${f1(y(b))}M${cap} ${f1(y(a))}h${f1(t)}M${cap} ${f1(y(b))}h${f1(t)}"/>${o && o[1] <= top ? `<circle class="ring" cx="${X}" cy="${f1(y(o[1]))}" r="2.8"/>` : ''}<path class="med" d="M${f1(x(k) - t)} ${f1(y(m))}h${f1(2 * t)}"/>${hit(x(k) - w / 2, w, `${k}: median €${n0(m)}, ${n0(n)} payments`)}`;
  }).join(''));
}
export const paidKey = (other) => `<p class="key"><span><svg viewBox="0 0 18 12"><path class="med" d="M2 6h14"/></svg>median</span> <span><svg viewBox="0 0 18 12"><path class="range" d="M9 1v10M6 1h6M6 11h6"/></svg>middle 80% of payments</span>${other ? ` <span><svg viewBox="0 0 18 12"><circle class="ring" cx="9" cy="6" r="2.8"/></svg>median of ${h(other)}</span>` : ''}</p>`;

/** Many journals together, first list = 100. pts: [[date, lower quarter, median, upper quarter]] */
export function index(pts, label) {
  const a = T0(pts[0][0]), b = T0(pts.at(-1)[0]), x = (d) => L + 6 + ((T0(d) - a) / (b - a)) * (W - L - R - 44), { step, top } = nice(Math.max(...pts.map((p) => p[3])) * 1.02), y = (v) => T + (H - T - B) * (1 - v / top);
  const line = (k) => pts.map((p) => `${f1(x(p[0]))} ${f1(y(p[k]))}`), y0 = +pts[0][0].slice(0, 4), y1 = +pts.at(-1)[0].slice(0, 4), ticks = [];
  for (let k = y0 + 1; k <= y1; k++) ticks.push([x(`${k}-01-01`), (y1 - k) % 2 ? '' : String(k), (y1 - k) % 2 > 0]);
  const marks = pts.map((p, i) => { const l = i ? (x(pts[i - 1][0]) + x(p[0])) / 2 : L, r = i + 1 < pts.length ? (x(pts[i + 1][0]) + x(p[0])) / 2 : x(p[0]) + 16; return `<circle class="dot" cx="${f1(x(p[0]))}" cy="${f1(y(p[2]))}" r="3"/>${hit(l, Math.max(6, r - l), `${p[0]}: ${n0(p[2])}, middle half ${n0(p[1])} to ${n0(p[3])}`)}`; }).join('');
  return frame(label, top, step, ticks, `<path class="band" d="M${line(1).join('L')}L${line(3).reverse().join('L')}Z"/><path class="line" d="M${line(2).join('L')}"/>${marks}<text class="val" x="${W - R}" y="${f1(y(pts.at(-1)[2]) + 5)}" text-anchor="end">${n0(pts.at(-1)[2])}</text>`);
}

/** How many journals charge how much. bins: counts per 500 dollars, the last one open; free: journals without a fee */
export function bars(free, bins, label) {
  const all = [free, ...bins], w = (W - L - R - 8) / all.length, m = nice(Math.max(...all, 4)), step = Math.max(1, Math.ceil(m.step)), top = Math.ceil(Math.max(...all) / step) * step, y = (v) => T + (H - T - B) * (1 - v / top);
  const name = (i) => (i === 0 ? 'no fee' : i === all.length - 1 ? `US$${n0((i - 1) * 500)} and more` : `under US$${n0(i * 500)}${i > 1 ? `, at least US$${n0((i - 1) * 500)}` : ''}`);
  const ticks = [[L + 4 + w / 2, 'none', false], ...bins.map((_, i) => [L + 4 + (i + 1) * w, i % 2 ? '' : i ? n0(i * 500) : '', i % 2 > 0])].filter((t, i) => i !== 1);
  return frame(label, top, step, ticks, all.map((v, i) => `<rect class="${i ? 'bar' : 'bar free'}" x="${f1(L + 5 + i * w)}" y="${f1(y(v))}" width="${f1(w - 2)}" height="${f1(H - B - y(v))}"/>${hit(L + 4 + i * w, w, `${name(i)}: ${n0(v)} journals`)}`).join(''));
}
