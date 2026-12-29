// The look: a winter landscape. The top of a page is sky, and the snow of every winter on record lies on the ground line as white drifts.
import { h } from '../../kit/site.mjs';
export const css = `@font-face{font-family:Archivo;src:url(/last-snow/archivo.woff2) format('woff2');font-weight:100 900;font-stretch:62% 125%;font-display:swap}
:root{color-scheme:light dark;--sky:#cddfed;--sky2:#dfeaf3;--snow:#fff;--page:#f8fafc;--ink:#10294a;--soft:#4a6180;--line:#cfdae5;--deep:#1c4f8f;--now:#c23b22;--edge:#7e9cba}
@media(prefers-color-scheme:dark){:root{--sky:#14304a;--sky2:#1a3a57;--snow:#e8f1f9;--page:#0b1a29;--ink:#e3edf6;--soft:#9db3c9;--line:#26405a;--deep:#8fc0ee;--now:#ff8a6b;--edge:#5f82a3}}
*{box-sizing:border-box}html{-webkit-text-size-adjust:100%}
body{margin:0;background:var(--page);color:var(--ink);font:17px/1.6 Archivo,system-ui,sans-serif;font-variant-numeric:tabular-nums}
a{color:var(--deep);text-decoration-thickness:1px;text-underline-offset:3px}a:hover{text-decoration-thickness:2px}:focus-visible{outline:3px solid var(--now);outline-offset:2px}
.in{max-width:67rem;margin:0 auto;padding:0 1.25rem}
.sky{background:var(--sky);overflow:hidden}
nav{display:flex;flex-wrap:wrap;gap:.3rem 1.4rem;align-items:baseline;padding:1rem 0 0;font-size:.95rem}nav a{color:var(--ink);text-decoration:none}nav a:hover{text-decoration:underline}nav .b{font-weight:700;font-stretch:112%;margin-right:auto}
.crumb{margin:2.2rem 0 0;font-size:.95rem;color:var(--soft)}.crumb a{color:var(--soft)}
h1{font-size:clamp(1.25rem,3.2vw,1.6rem);font-weight:600;line-height:1.25;margin:.2rem 0 .3rem}
.big{font-stretch:68%;font-weight:560;font-size:clamp(3.1rem,11.5vw,7.4rem);line-height:.94;letter-spacing:-.012em;margin:0}
.big>span{display:block;font-weight:300}
.lead{font-size:clamp(1.08rem,2vw,1.22rem);line-height:1.5;max-width:40rem;margin:1.1rem 0 0}
.asof{color:var(--soft);font-size:.92rem;margin:.5rem 0 0;max-width:40rem}
.drift{margin:1.6rem 0 0;position:relative}.drift svg{display:block;width:100%;height:clamp(110px,17vw,190px)}
.drift i{position:absolute;font-style:normal;font-size:.8rem;line-height:1.2;white-space:nowrap;color:var(--ink);transform:translateX(-50%)}.drift i.l{transform:none}.drift i.r{transform:translateX(-100%)}
.ground{background:var(--page)}.years{position:relative;height:1.7rem;font-size:.8rem;color:var(--soft)}.years span{position:absolute;top:.3rem;transform:translateX(-50%)}.years span:first-child{transform:none}.years span:last-child{transform:translateX(-100%);left:100%!important;color:var(--now);font-weight:650}.key{font-size:.88rem;color:var(--soft);margin:.35rem 0 0;max-width:46rem}
main section{margin:3rem 0 0;max-width:46rem}main section.wide{max-width:none}.pair{display:grid;gap:0 4.5rem}@media(min-width:58rem){.pair{grid-template-columns:minmax(0,1.55fr) minmax(0,1fr)}}
h2{font-size:1.5rem;line-height:1.2;font-weight:650;font-stretch:88%;margin:0 0 .6rem}h3{font-size:1.05rem;margin:1.6rem 0 .3rem}p{margin:.6rem 0}
table{border-collapse:collapse;width:100%;font-size:.97rem;margin:1rem 0 0}caption{text-align:left;color:var(--soft);font-size:.9rem;padding-bottom:.4rem}th{text-align:left;font-weight:500;color:var(--soft);font-size:.86rem;vertical-align:bottom}th,td{padding:.42rem .9rem .42rem 0;border-bottom:1px solid var(--line)}td.n,th.n{text-align:right}code{font-size:.86em;overflow-wrap:anywhere}td{white-space:nowrap}td:has(a){white-space:normal}tr.on td{font-weight:650}tr.on td:first-child{box-shadow:-.75rem 0 0 var(--page),-1rem 0 0 var(--now)}
.scroll{overflow-x:auto}.facts{display:grid;grid-template-columns:repeat(auto-fit,minmax(13.5rem,1fr));gap:0 2rem;margin:2.4rem 0 0;max-width:none}.facts div{border-top:2px solid var(--ink);padding:.6rem 0 1.2rem}.facts dt{font-size:.9rem;color:var(--soft)}.facts dd{margin:0;font-size:1.45rem;line-height:1.2;font-stretch:80%;font-weight:600}.facts small{display:block;font-size:.88rem;font-weight:400;font-stretch:100%;color:var(--soft);line-height:1.4;margin-top:.25rem}
.q{position:relative;max-width:34rem;margin:1.4rem 0 0}.q label{display:block;font-size:.95rem;margin-bottom:.3rem}.q input{width:100%;font:inherit;font-size:1.15rem;padding:.75rem .9rem;border:2px solid var(--ink);border-radius:0;background:var(--page);color:var(--ink)}
#r{list-style:none;margin:0;padding:0;position:absolute;z-index:3;left:0;right:0;background:var(--page);border:2px solid var(--ink);border-top:0}#r:empty{display:none}#r li{padding:.5rem .9rem;border-bottom:1px solid var(--line)}#r a{text-decoration:none;font-weight:600;display:block}#r small{color:var(--soft);font-weight:400}
h1.ask{font-stretch:72%;font-size:clamp(2.7rem,8vw,5rem);line-height:.95;letter-spacing:-.012em;margin:2.6rem 0 0}.pad{height:2.2rem}.duo{display:grid;gap:1rem 3rem}@media(min-width:52rem){.duo{grid-template-columns:minmax(0,1.25fr) minmax(0,1fr)}}.duo .map{padding:2rem 0 0}.duo .map svg{max-height:38rem}.map{padding:1.4rem 0 0}
.map svg{display:block;width:100%;height:auto}.map .land{fill:var(--sky2);stroke:var(--edge);stroke-width:1}.map .in2{fill:none;stroke:var(--edge);stroke-width:.6;opacity:.7}.map circle{stroke:var(--ink);stroke-width:.8}.map a:hover circle{stroke-width:2.4}
.k0{fill:#fff}.k1{fill:#a9cdec}.k2{fill:#5b9bd6}.k3{fill:#1f5a9c}.k4{fill:#0a1f3c}.lg{display:flex;flex-wrap:wrap;gap:.2rem 1.2rem;list-style:none;padding:.7rem 0 0;margin:0;font-size:.88rem}.duo .lg{padding-bottom:1.6rem}.lg svg{width:.85rem;height:.85rem;vertical-align:-.08rem;margin-right:.35rem}.lg circle{stroke:var(--ink);stroke-width:1}
.cols{columns:13rem;column-gap:2rem;padding:0;list-style:none}.cols li{break-inside:avoid;padding:.16rem 0}.also{color:var(--soft);font-size:.95rem}
.two{display:grid;grid-template-columns:repeat(auto-fit,minmax(19rem,1fr));gap:0 3rem;max-width:none!important}
footer{margin:4.5rem 0 0;border-top:1px solid var(--line);padding:1.4rem 0 3rem;font-size:.92rem;color:var(--soft)}footer p{max-width:46rem}
@media(max-width:34rem){.hide{display:none}table{font-size:.92rem}th,td{padding-right:.6rem}nav .b{width:100%}}`;

/** Drifts: one column per winter. v(row) = height, null = not enough readings. Returns the picture and the words below it. */
export function drift(rows, { v, y0, label, alt, names }) {
  const a = rows[0].y, n = y0 - a + 1, by = new Map(rows.map((r) => [r.y, r])), W = 1000, H = 160, step = W / n, vals = rows.map((r) => v(r) || 0), max = Math.max(...vals), top = rows.find((r) => (v(r) || 0) === max);
  let snow = '', none = '', gaps = '';
  for (let i = 0; i < n; i++) { const r = by.get(a + i), x = (i + 0.5) * step, val = r ? v(r) : null, f = (k) => (x + k * step).toFixed(1);
    if (val === null || val === undefined) gaps += `M${f(0)} ${H}v-12`;
    else if (val > 0) { const y = (H - 7 - (H - 34) * (val / max)).toFixed(1); snow += `M${f(-0.95)} ${H}C${f(-0.5)} ${H} ${f(-0.42)} ${y} ${f(0)} ${y}S${f(0.5)} ${H} ${f(0.95)} ${H}z`; }
    else none += `M${f(-0.14)} ${H}v-3h${(0.28 * step).toFixed(1)}v3z`; }
  const px = max > 0 ? ((top.y - a + 0.5) / n) * 100 : 0, ticks = [a, ...[1 / 4, 1 / 2, 3 / 4].map((k) => Math.round((a + n * k) / 10) * 10).filter((y, i, l) => y - a > n * 0.12 && y0 - y > n * 0.1 && l.indexOf(y) === i)];
  return `<div class="drift">${max > 0 ? `<i class="${px < 12 ? 'l' : px > 88 ? 'r' : ''}" style="left:${px.toFixed(1)}%;top:0">${h(label(top, max))}</i>` : ''}<svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" role="img" aria-label="${h(alt)}"><path d="${snow}" fill="var(--snow)"/><path d="${none}" fill="var(--edge)"/><path d="${gaps}" stroke="var(--edge)" stroke-width="1" stroke-dasharray="3 3"/><path d="M${((n - 1) * step).toFixed(1)} ${H - 2.5}H${W}" stroke="var(--now)" stroke-width="5"/></svg></div></div><div class="ground"><div class="in"><div class="years" aria-hidden="true">${ticks.map((y) => `<span style="left:${(((y - a) / n) * 100).toFixed(1)}%">${y}</span>`).join('')}<span>${names.now}</span></div><p class="key">${names.key}</p>`;
}
export const map = (m, dots, alt) => `<div class="map"><svg viewBox="0 -8 ${m.w} ${m.h + 16}" role="img" aria-label="${h(alt)}"><path class="land" d="${m.land}"/>${m.lines ? `<path class="in2" d="${m.lines}"/>` : ''}${dots.map((d) => `<a href="${d.href}"><circle class="k${d.k}" cx="${d.x}" cy="${d.y}" r="${d.r || 6}"><title>${h(d.t)}</title></circle></a>`).join('')}</svg></div>`;
export const legend = (l) => `<ul class="lg">${l.map((t, i) => `<li><svg viewBox="0 0 16 16" aria-hidden="true"><circle class="k${i}" cx="8" cy="8" r="7"/></svg>${h(t)}</li>`).join('')}</ul>`;
export const table = (cap, head, rows) => `<div class="scroll"><table><caption>${cap}</caption><thead><tr>${head.map((t) => (Array.isArray(t) ? `<th class="${t[1]}" scope="col">${t[0]}</th>` : `<th scope="col">${t}</th>`)).join('')}</tr></thead><tbody>${rows.map((r) => `<tr${r.on ? ' class="on"' : ''}>${(r.c || r).map((t, i) => { const k = Array.isArray(head[i]) ? head[i][1] : ''; return `<td${k ? ` class="${k}"` : ''}>${t}</td>`; }).join('')}</tr>`).join('')}</tbody></table></div>`;
/** Keeps "706 days" right when a page is older than today. */
export const ticker = `<script>for(const e of document.querySelectorAll('[data-d]')){const n=Math.floor((Date.now()-new Date(e.dataset.d+'T00:00'))/864e5);if(n>0)e.textContent=n.toLocaleString(document.documentElement.lang)}</script>`;
