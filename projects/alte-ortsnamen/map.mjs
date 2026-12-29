// The map sheet of a page, the small overview and the dot map of the start page. All drawn here, no map service is asked.
import { readFileSync } from 'node:fs';
const here = new URL('./', import.meta.url).pathname, line = JSON.parse(readFileSync(`${here}grenzen.json`, 'utf8')), water = JSON.parse(readFileSync(`${here}wasser.json`, 'utf8'));
const box = (l) => { let a = 99, b = 99, c = -99, d = -99; for (let i = 0; i < l.length; i += 2) { a = Math.min(a, l[i]); c = Math.max(c, l[i]); b = Math.min(b, l[i + 1]); d = Math.max(d, l[i + 1]); } return [a, b, c, d]; };
const LINES = [...line.borders.map((l) => ['g', l]), ...line.coast.map((l) => ['c', l]), ...water.rivers.map(([, r, l]) => [r <= 5 ? 'r big' : 'r', l]), ...water.lakes.map(([, l]) => ['s', l])].map(([k, l]) => [k, l, box(l)]);
const f1 = (n) => String(Math.round(n * 10) / 10), esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');
const wide = (s, px) => s.length * px * 0.49 + 2;

/** p in the middle, its surroundings with old names in black and today's names in violet, like an overprint. */
export function sheet(p, near, href, en = 0, W = 720, H = 480) {
  const M = 24, kmW = 46, ky = (H - 2 * M) / (kmW * (H - 2 * M) / (W - 2 * M)) * 111.2, kx = ky * Math.cos(p.lat * Math.PI / 180), X = (lon) => W / 2 + (lon - p.lon) * kx, Y = (lat) => H / 2 - (lat - p.lat) * ky;
  const w = p.lon - (W / 2 - M) / kx, e = p.lon + (W / 2 - M) / kx, s = p.lat - (H / 2 - M) / ky, n = p.lat + (H / 2 - M) / ky;
  const paths = {}; for (const [k, l, b] of LINES) if (b[0] < e && b[2] > w && b[1] < n && b[3] > s) { // only the stretch that shows
    let d = '', pen = false; for (let i = 0; i + 3 < l.length; i += 2) { const x0 = Math.min(l[i], l[i + 2]), x1 = Math.max(l[i], l[i + 2]), y0 = Math.min(l[i + 1], l[i + 3]), y1 = Math.max(l[i + 1], l[i + 3]); if (k !== 's' && (x0 > e || x1 < w || y0 > n || y1 < s)) { pen = false; continue; } if (!pen) d += `M${f1(X(l[i]))} ${f1(Y(l[i + 1]))}`; d += `L${f1(X(l[i + 2]))} ${f1(Y(l[i + 3]))}`; pen = true; }
    if (d) paths[k] = (paths[k] || '') + d; }
  const taken = [[W - M - 24 - 10 / 111.2 * ky, H - M - 38, W, H]], hit = (b) => b[0] < M + 2 || b[2] > W - M - 2 || b[1] < M + 2 || b[3] > H - M - 2 || taken.some((t) => b[0] < t[2] && b[2] > t[0] && b[1] < t[3] && b[3] > t[1]); let out = '';
  const put = (q, big) => { const x = X(q.lon), y = Y(q.lat), a = big ? 27 : q.pop > 20000 ? 17 : q.pop > 3000 ? 14.5 : 12.5, t = big ? 19 : a * 0.86, r = big ? 5.5 : q.pop > 20000 ? 3.6 : q.pop > 3000 ? 2.8 : 2, lw = Math.max(wide(q.name, a), wide(q.today, t)), h = a + t;
    for (const [dx, dy, an] of [[r + 5, 0, 'start'], [-r - 5, 0, 'end'], [0, -h / 2 - r - 3, 'middle'], [0, h / 2 + r + 4, 'middle']]) { const x0 = x + dx - (an === 'end' ? lw : an === 'middle' ? lw / 2 : 0), y0 = y + dy - h / 2, b = [x0 - 3, y0 - 1, x0 + lw + 3, y0 + h + 2]; if (hit(b)) continue; taken.push(b, [x - r - 1, y - r - 1, x + r + 1, y + r + 1]);
      const inner = `<circle cx="${f1(x)}" cy="${f1(y)}" r="${r}"/><text x="${f1(x + dx)}" y="${f1(y0 + a * 0.8)}" text-anchor="${an}" font-size="${a}">${esc(q.name)}</text><text class="t" x="${f1(x + dx)}" y="${f1(y0 + a + t * 0.78)}" text-anchor="${an}" font-size="${f1(t)}">${esc(q.today)}</text>`, u = !big && href(q); out += big ? `<g class="me">${inner}</g>` : u ? `<a href="${u}">${inner}</a>` : `<g>${inner}</g>`; return true; } return false; };
  put(p, true) || (taken.push([W / 2 - 8, H / 2 - 8, W / 2 + 8, H / 2 + 8]), out += `<circle cx="${W / 2}" cy="${H / 2}" r="5.5"/>`);
  let c = 0; for (const q of near.filter((q) => q.lon > w && q.lon < e && q.lat > s && q.lat < n).sort((a, b) => b.pop - a.pop || Math.hypot(a.lat - p.lat, a.lon - p.lon) - Math.hypot(b.lat - p.lat, b.lon - p.lon))) { if (c >= 16) break; if (put(q)) c++; }
  // frame with minutes, as on a survey sheet
  let tick = '', grid = ''; const deg = (v) => { const m = Math.round(v * 60); return `${Math.floor(m / 60)}°${String(m % 60).padStart(2, '0')}′`; };
  for (let m = Math.ceil(w * 60); m <= e * 60; m++) { const x = X(m / 60), ten = m % 10 === 0; tick += `M${f1(x)} ${M}v${ten ? -7 : -3.5}M${f1(x)} ${H - M}v${ten ? 7 : 3.5}`; if (ten) { grid += `M${f1(x)} ${M}V${H - M}`; if (x > M + 40 && x < W - M - 40) out += `<text class="d" x="${f1(x + 4)}" y="${M - 8}">${deg(m / 60)}</text>`; } }
  for (let m = Math.ceil(s * 60); m <= n * 60; m++) { const y = Y(m / 60), ten = m % 10 === 0; tick += `M${M} ${f1(y)}h${ten ? -7 : -3.5}M${W - M} ${f1(y)}h${ten ? 7 : 3.5}`; if (ten) { grid += `M${M} ${f1(y)}H${W - M}`; if (y > M + 40 && y < H - M - 40) out += `<text class="d" transform="translate(${M - 9} ${f1(y - 4)}) rotate(-90)">${deg(m / 60)}</text>`; } }
  const u10 = 10 / 111.2 * ky, id = `c${p.q}`;
  return `<svg class="sheet" viewBox="0 0 ${W} ${H}" role="group" aria-label="${en ? `Map: ${esc(p.name)} (${esc(p.today)}) and its surroundings` : `Karte: ${esc(p.name)} (${esc(p.today)}) und Umgebung`}"><clipPath id="${id}"><path d="M${M} ${M}H${W - M}V${H - M}H${M}z"/></clipPath><g clip-path="url(#${id})"><path class="n" d="${grid}"/>${Object.entries(paths).map(([k, d]) => `<path class="${k}" d="${d}"/>`).join('')}</g><path class="f" d="M${M} ${M}H${W - M}V${H - M}H${M}z${tick}"/>${out}<g class="k"><path d="M${f1(W - M - 12 - u10)} ${H - M - 12}h${f1(u10)}m0-4v4m${f1(-u10)} 0v-4m${f1(u10 / 2)} 0v4"/><text x="${f1(W - M - 12 - u10 / 2)}" y="${H - M - 19}" text-anchor="middle">10 km</text></g></svg>`;
}

// overview: Mercator, 5 to 31 degrees east, down to Dubrovnik
export const EU = { w: 5, e: 30.6, s: 42.3, n: 59.8 }; const merc = (lat) => Math.log(Math.tan(Math.PI / 4 + lat * Math.PI / 360)), EW = 1000, K = EW / ((EU.e - EU.w) * Math.PI / 180), EH = Math.round((merc(EU.n) - merc(EU.s)) * K);
export const size = [EW, EH], ex = (lon) => (lon - EU.w) / (EU.e - EU.w) * EW, ey = (lat) => (merc(EU.n) - merc(lat)) * K;
export const shown = (p) => p.lon > EU.w && p.lon < EU.e && p.lat > EU.s && p.lat < EU.n; // a few places in the east of Ukraine lie beyond the sheet
export const pct = (p) => `left:${(ex(p.lon) / EW * 100).toFixed(2)}%;top:${(ey(p.lat) / EH * 100).toFixed(2)}%`;
const poly = (k, step) => { let d = ''; for (const [c, l] of LINES) if (k.includes(c)) { let px, py; for (let i = 0; i < l.length; i += 2) { const x = ex(l[i]), y = ey(l[i + 1]), end = i + 2 >= l.length; if (i && !end && Math.hypot(x - px, y - py) < step) continue; d += `${i ? 'L' : 'M'}${f1(x)} ${f1(y)}`; px = x; py = y; } } return d; };
export const overview = () => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${EW} ${EH}"><g fill="none" stroke="#000" stroke-linejoin="round"><path stroke-width="1.6" d="${poly(['c'], 2.2)}"/><path stroke-width="1.5" stroke-dasharray="7 4 1.5 4" d="${poly(['g'], 2.2)}"/></g></svg>`;
export const dots = (list, r = 2.3) => { let d = ''; for (const p of list.filter(shown).sort((a, b) => a.lon - b.lon)) d += `M${f1(ex(p.lon))} ${f1(ey(p.lat))}h0`; return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${EW} ${EH}"><path stroke="#000" stroke-width="${r}" stroke-linecap="round" d="${d}"/></svg>`; };
