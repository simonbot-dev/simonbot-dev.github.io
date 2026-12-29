// The look: domino tiles. Two halves that meet when they fit and stand apart when they don't. One color per partner.
import { h, words } from '../../../kit/site.mjs';
export const w = words('en-US');
export const COLOR = { react: '#0b6f94', next: '#33333d', vue: '#1c7a52', angular: '#b8224a', svelte: '#bd4009', eslint: '#4b3fc4', vite: '#7c35c0', vitest: '#4d7212', typescript: '#2058a8', tailwindcss: '#0b7880', webpack: '#38648f', babel: '#846000', rollup: '#b93226', node: '#386f29', '': '#26233a' };
export const css = (base) => `
@font-face{font-family:Head;src:url(${base}/fonts/head.woff2) format("woff2");font-weight:200 800;font-display:swap}
@font-face{font-family:Sans;src:url(${base}/fonts/sans.woff2) format("woff2");font-weight:300 700;font-display:swap}
@font-face{font-family:Mono;src:url(${base}/fonts/mono.woff2) format("woff2");font-weight:300 700;font-display:swap}
:root{color-scheme:light dark;--bg:#fff;--ink:#1c1a27;--soft:#5b586b;--line:#d9d7e2;--panel:#f4f3f8;--yes:#176b45;--no:#b3261e;--tile:#fff;--tink:#1c1a27}
@media(prefers-color-scheme:dark){:root{--bg:#15141c;--ink:#eceaf4;--soft:#a9a5bb;--line:#363345;--panel:#1f1d29;--yes:#6fd0a0;--no:#ff9a8f}}
@media(prefers-color-scheme:dark){body{--kt:color-mix(in srgb,var(--k) 45%,#fff)!important}}
*{box-sizing:border-box}html{-webkit-text-size-adjust:100%}
body{--kt:var(--k);margin:0;background:var(--bg);color:var(--ink);font:400 1.0625rem/1.55 Sans,system-ui,sans-serif}
.in{max-width:66rem;margin:0 auto;padding:0 1.25rem}
a{color:inherit;text-decoration-color:var(--kt);text-decoration-thickness:2px;text-underline-offset:.18em}a:hover{color:var(--kt)}
:focus-visible{outline:3px solid var(--kt);outline-offset:2px;border-radius:3px}
code,.m,pre{font-family:Mono,ui-monospace,monospace;font-size:.9em}
h1,h2,h3{font-family:Head,Sans,sans-serif;line-height:1.12;text-wrap:balance}
h1{font-size:clamp(1.9rem,5.2vw,3.3rem);font-weight:700;letter-spacing:-.022em;margin:0;overflow-wrap:anywhere}
h2{font-size:1.55rem;font-weight:650;letter-spacing:-.01em;margin:3rem 0 .7rem}h3{font-size:1.1rem;margin:1.6rem 0 .3rem}
@media(min-width:40rem){.pkg{white-space:nowrap}}
p{margin:.7rem 0;max-width:42rem}
.band{background:var(--k);color:#fff}.band a{text-decoration-color:rgba(255,255,255,.55)}.band a:hover{color:#fff;text-decoration-color:#fff}.band :focus-visible{outline-color:#fff}
.top{display:flex;flex-wrap:wrap;gap:.3rem 1.4rem;align-items:center;padding:.9rem 0;font-size:.98rem}.top a{text-decoration:none}.top a:hover{text-decoration:underline}
.top .name{font:700 1.15rem Head,sans-serif;margin-right:auto;display:flex;gap:.55rem;align-items:center}.top svg{display:block}
.hero{padding:1.7rem 0 2.6rem}.hero p{font-size:1.2rem;line-height:1.45;max-width:44rem;margin:1rem 0 0}.hero .crumb{font-size:.95rem;margin:0 0 .5rem;opacity:.9}
.tile{display:flex;width:max-content;max-width:100%;margin:1.7rem 0 .3rem;font-family:Head,sans-serif;color:var(--tink)}
.tile>*{background:var(--tile);padding:1rem 1.35rem;min-width:8.5rem;display:flex;flex-direction:column;justify-content:center;box-shadow:0 .22rem 0 rgba(0,0,0,.28)}
.tile>:first-child{border-radius:.8rem 0 0 .8rem}.tile>:last-child{border-radius:0 .8rem .8rem 0;border-left:2px solid var(--tink)}
.tile b{font-size:1.45rem;line-height:1.15;font-weight:700;overflow-wrap:anywhere}.tile small{font:400 .92rem Sans,sans-serif;color:#555166;margin-top:.15rem}
.tile.no{gap:.95rem}.tile.no>*{border-radius:.8rem;border:0}.tile.no>:last-child{transform:translateY(.75rem) rotate(1.6deg)}.tile.no{margin-bottom:1.1rem}
.tile.open>:last-child{border-left-style:dashed;background:repeating-linear-gradient(135deg,#fff 0 9px,#ececf2 9px 11px)}
.tile.part>:last-child{transform:translateY(.55rem)}.tile.silent>:last-child{background:transparent;color:#fff;border:2px dashed #fff;box-shadow:none}.tile.silent small:last-child{color:#fff}
.tiles{display:flex;flex-wrap:wrap;gap:.2rem 2.2rem;align-items:flex-start}
li{max-width:48rem}.scroll{overflow-x:auto;max-width:100%}table{border-collapse:collapse;width:100%;font-size:.98rem}caption{text-align:left;color:var(--soft);padding-bottom:.5rem}
th{text-align:left;font-weight:600;color:var(--soft);font-size:.9rem}td,th{padding:.55rem .9rem .55rem 0;border-bottom:1px solid var(--line);vertical-align:top}td:last-child,th:last-child{padding-right:0}thead th{border-bottom:2px solid var(--ink);vertical-align:bottom}
.r{text-align:right;font-variant-numeric:tabular-nums}.nb{white-space:nowrap}.dim{color:var(--soft)}td code{overflow-wrap:anywhere}
.pips{display:flex;gap:.22rem;flex-wrap:nowrap}.pip{display:inline-flex;min-width:2.15rem;height:1.75rem;padding:0 .4rem;align-items:center;justify-content:center;border-radius:.3rem;font:600 .9rem Head,sans-serif;font-variant-numeric:tabular-nums;border:2px solid var(--c)}
.pip.yes{background:var(--c);color:#fff}.pip.open{color:var(--ink);background:repeating-linear-gradient(135deg,transparent 0 4px,color-mix(in srgb,var(--c) 30%,transparent) 4px 6px)}.pip.no{border:2px solid var(--line);color:var(--soft);text-decoration:line-through;font-weight:400}.pip.part{border-style:dashed;color:var(--ink)}
@media(prefers-color-scheme:dark){.pip{border-color:color-mix(in srgb,var(--c) 70%,#fff)}}
.key{display:flex;flex-wrap:wrap;gap:.4rem 1.3rem;font-size:.92rem;color:var(--soft);align-items:center;margin:.8rem 0}.key span{display:flex;gap:.45rem;align-items:center}
pre{background:var(--panel);padding:.85rem 1rem;border-radius:.5rem;overflow-x:auto;margin:.6rem 0;max-width:46rem;line-height:1.5}
.quote{border-left:4px solid var(--no);padding:.1rem 0 .1rem 1rem;margin:1rem 0;max-width:42rem}.quote p{margin:.2rem 0;overflow-wrap:anywhere}
svg text{font-family:Sans,sans-serif;fill:var(--soft);font-size:13px}svg .l{stroke:var(--line)}svg .n{fill:var(--ink);font-weight:600}figure{margin:1rem 0}figcaption{color:var(--soft);font-size:.95rem;max-width:42rem;margin-top:.5rem}figure svg{width:100%;height:auto;display:block}figure svg.n{display:none}@media(max-width:40rem){figure svg.w{display:none}figure svg.n{display:block}}
.find{position:relative;max-width:34rem;margin-top:1.6rem}.find label{display:block;font-weight:600;margin-bottom:.35rem}.find input{width:100%;font:500 1.15rem Mono,monospace;padding:.75rem .9rem;border:0;border-radius:.6rem;background:#fff;color:#1c1a27}.find input::placeholder{color:#6d6a7c}
.find ul{list-style:none;margin:.35rem 0 0;padding:0;background:#fff;color:#1c1a27;border-radius:.6rem;position:absolute;left:0;right:0;z-index:3;overflow:hidden;box-shadow:0 .5rem 1.6rem rgba(0,0,0,.3)}.find li{border-bottom:1px solid #e4e2ec}.find li a,.find li:not(:has(a)){display:block;padding:.55rem .9rem;color:#1c1a27;text-decoration:none;font-family:Mono,monospace;font-size:.95rem;overflow-wrap:anywhere}.find li a:hover,.find li a:focus{background:#eeedf5;color:#1c1a27}.find small{font-family:Sans,sans-serif;color:#555166;display:block}
.cols{columns:3 15rem;list-style:none;padding:0}.cols li{break-inside:avoid;padding:.2rem 0;overflow-wrap:anywhere}
.btn{font:600 1rem Sans,sans-serif;padding:.65rem 1.15rem;border:0;border-radius:.5rem;background:var(--k);color:#fff;cursor:pointer}.btn.plain{background:none;color:inherit;border:2px solid var(--line)}
main>p:first-child{margin-top:2.2rem}footer{margin-top:4.5rem;border-top:1px solid var(--line);padding:1.4rem 0 3rem;color:var(--soft);font-size:.95rem}footer p{max-width:46rem}
.v{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%)}
@media(max-width:40rem){.stack thead{display:none}.stack tr{display:grid;grid-template-columns:auto 1fr;gap:.1rem .9rem;border-bottom:1px solid var(--line);padding:.7rem 0}.stack td,.stack th{border:0;padding:0;display:grid;grid-template-columns:subgrid;grid-column:1/-1;text-align:left;align-items:baseline}.stack tr>:first-child{display:block;padding-bottom:.15rem;font-size:1rem}.stack td::before{content:attr(data-l);color:var(--soft);font-size:.9rem}.stack td:not(:first-child)>*{grid-column:2}.stack .c br{display:none}.stack .c .dim{margin-left:.5rem}pre{white-space:pre-wrap;overflow-wrap:anywhere}.tile>*{min-width:0;padding:.8rem .95rem}.tile b{font-size:1.1rem}.hero p{font-size:1.08rem}.wide{display:none}h2{margin-top:2.4rem}td,th{padding-right:.6rem}.top .name{width:100%}}`;

export const mark = `<svg width="38" height="20" viewBox="0 0 38 20" aria-hidden="true"><rect width="38" height="20" rx="4" fill="#fff"/><path d="M19 2v16" stroke="#26233a" stroke-width="1.6"/><g fill="#26233a"><circle cx="6" cy="6" r="2"/><circle cx="13" cy="14" r="2"/><circle cx="25" cy="6" r="2"/><circle cx="32" cy="14" r="2"/></g></svg>`;
/** page.partner decides the color, page.hero is the part on the colored band. */
export const layout = (cfg, day, dress) => ({ path, body, url }) => { const { partner = '', hero = '', crumb = '' } = dress.get(path) || {};
  return `<body style="--k:${COLOR[partner]}"><header class="band"><div class="in"><nav class="top" aria-label="Site"><a class="name" href="${url()}">${mark}${h(cfg.name)}</a><a href="${url('check/')}">Check your package.json</a><a href="${url('eresolve/')}">ERESOLVE</a><a href="${url('deprecated/')}">Deprecated</a><a href="${url('about/')}">About</a></nav><div class="hero">${crumb ? `<p class="crumb">${crumb}</p>` : ''}${hero}</div></div></header><main class="in">${body}</main><footer><div class="in"><p>Read from the public npm registry on <!--day-->${w.date(day)}<!--/day-->. "Allows" means what a package's own metadata says, not that anyone has tested it. <a href="${url('about/')}">How this works</a>, <a href="${url('data.csv')}">data as CSV</a>, <a href="${url('feed.xml')}">feed</a>.</p><p>Not connected with npm or any project named here. One of several open data sites on <a href="${cfg.origin}/">simonbot-dev.github.io</a>.</p></div></footer></body>`; };

export const tile = (state, left, leftSmall, right, rightSmall) => `<div class="tile ${state}"><div><b>${h(left)}</b><small>${h(leftSmall)}</small></div><div><b>${h(right)}</b><small>${h(rightSmall)}</small></div></div>`;
const SAY = { yes: 'allowed, the range was written for it', open: 'allowed by a range with no upper end', part: 'only some versions allowed', no: 'not allowed', silent: 'not mentioned', odd: 'unreadable' };
export const pip = (m, s) => `<span class="pip ${s}" title="${m}: ${SAY[s]}">${m}<span class="v"> ${SAY[s]}</span></span>`;
export const key = `<div class="key" style="--c:var(--kt)"><span><i class="pip yes" aria-hidden="true">9</i> allowed, range written for it</span><span><i class="pip open" aria-hidden="true">9</i> allowed, range has no upper end</span><span><i class="pip part" aria-hidden="true">9</i> only some versions</span><span><i class="pip no" aria-hidden="true">9</i> not allowed</span></div>`;

const t0 = (d) => Date.parse(`${d}T00:00:00Z`);
/** Bars over time: during which time did the newest version allow a major? rows: [{label, born, bars: [[from, to, 'yes'|'open']]}] */
export const gantt = (...a) => draw(a, 860, 'w', 9) + draw(a, 430, 'n', 5);
function draw([rows, from, to, color, label], W, cls, ticks) {
  const L = 92, R = 12, rh = 34, top = 6, H = rows.length * rh + 34 + top, x = (d) => L + (Math.max(t0(from), Math.min(t0(to), t0(d))) - t0(from)) / (t0(to) - t0(from)) * (W - L - R);
  const y0 = Number(from.slice(0, 4)), y1 = Number(to.slice(0, 4)), step = Math.ceil((y1 - y0 + 1) / ticks), years = []; for (let y = y0 + 1; y <= y1; y += step) years.push(y);
  return `<svg class="${cls}" viewBox="0 0 ${W} ${H}" role="img" aria-label="${h(label)}" style="--c:${color}"><defs><pattern id="h${cls}" width="7" height="7" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><path d="M0 0v7" stroke="var(--kt)" stroke-width="3" opacity=".55"/></pattern></defs>${years.map((y) => `<path class="l" d="M${x(`${y}-01-01`).toFixed(1)} 0V${H - 28}"/><text x="${x(`${y}-01-01`).toFixed(1)}" y="${H - 9}" text-anchor="middle">${y}</text>`).join('')}${rows.map((r, i) => { const y = i * rh + top; return `<text class="n" x="0" y="${y + 21}">${h(r.label)}</text>${r.bars.map(([a, b, s]) => `<rect x="${x(a).toFixed(1)}" y="${y + 7}" width="${Math.max(2, x(b) - x(a)).toFixed(1)}" height="19" rx="3" fill="${s === 'yes' ? 'var(--kt)' : `url(#h${cls})`}"${s === 'open' ? ' stroke="var(--kt)"' : ''}/>`).join('')}${t0(r.born) >= t0(from) ? `<path d="M${x(r.born).toFixed(1)} ${y + 2}v29" stroke="var(--ink)" stroke-width="2.5"/><circle cx="${x(r.born).toFixed(1)}" cy="${y + 2.5}" r="4" fill="var(--ink)"/>` : ''}`; }).join('')}</svg>`;
}
/** Share over time as two stacked areas. pts: [[day, yes, open]] in percent. */
export const share = (...a) => area(a, 860, 'w', 7) + area(a, 430, 'n', 3);
function area([pts, label], W, cls, ticks) {
  const H = 270, L = 44, R = 108, B = 28, n = pts.length - 1, x = (i) => L + i / Math.max(1, n) * (W - L - R), y = (p) => 10 + (1 - p / 100) * (H - B - 10), P = (f) => pts.map((p, i) => `${x(i).toFixed(1)} ${y(f(p)).toFixed(1)}`);
  const top = P((p) => p[1] + p[2]), mid = P((p) => p[2]), every = Math.ceil(pts.length / ticks), z = pts[n];
  return `<svg class="${cls}" viewBox="0 0 ${W} ${H}" role="img" aria-label="${h(label)}"><defs><pattern id="h${cls}" width="7" height="7" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><path d="M0 0v7" stroke="var(--kt)" stroke-width="3" opacity=".45"/></pattern></defs>${[0, 25, 50, 75, 100].map((p) => `<path class="l" d="M${L} ${y(p)}H${W - R}"/><text x="${L - 8}" y="${y(p) + 4}" text-anchor="end">${p}%</text>`).join('')}<path d="M${x(0)} ${y(0)}L${mid.join('L')}L${x(n)} ${y(0)}Z" fill="url(#h${cls})"/><path d="M${top.join('L')}L${[...mid].reverse().join('L')}Z" fill="var(--kt)"/>${pts.map((p, i) => (i % every || i > n - every / 2 ? '' : `<text x="${x(i).toFixed(1)}" y="${H - 6}" text-anchor="${i ? 'middle' : 'start'}">${w.date(p[0], { year: 'numeric', month: 'short' })}</text>`)).join('')}<text class="n" x="${W - R + 10}" y="${y(z[2] + z[1] / 2) + 4}">by name ${Math.round(z[1])}%</text><text class="n" x="${W - R + 10}" y="${y(z[2] / 2) + 4}">open end ${Math.round(z[2])}%</text></svg>`;
}
