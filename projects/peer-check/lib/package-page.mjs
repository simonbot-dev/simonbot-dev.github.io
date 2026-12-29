// The page of one package: can I install this with React 19, since which version, and what if not?
import { h } from '../../../kit/site.mjs';
import { w, tile, pip, key, gantt, COLOR } from './look.mjs';
import { LABEL, NAMES, days, median, periods, ok } from './facts.mjs';
import { major } from './model.mjs';
const D = (d) => w.date(d), Y = (d) => d.slice(0, 4), C = (s) => `<code>${h(s)}</code>`;
export const span = (n) => { n = Math.abs(n); return n === 0 ? 'the same day' : n === 1 ? 'one day' : n < 60 ? `${n} days` : n < 700 ? `${Math.round(n / 30.4)} months` : `${(n / 365.25).toFixed(1).replace('.0', '')} years`; };
const after = (n) => (n === 0 ? 'on the same day as' : `${span(n)} ${n > 0 ? 'after' : 'before'}`);
const sub = (d) => { const p = d.split('/'); return p.map(encodeURIComponent).join('/').replace(/%40/g, '@'); };
export const pathOf = (n) => `p/${sub(n)}/`;
const cut = (s, n) => (s.length > n ? `${s.slice(0, n - 1).trimEnd()}…` : s);

export function packagePage(p, F, ctx) {
  const id = p.main, L = LABEL[id], M = F.top[id], m = M.m, v = p.now, P = `${L} ${m}`, name = C(p.n), names = NAMES[id], maj = F.majors[id], who = `${L} ${m} itself`;
  const allowed = p.on[id].filter((x) => ok(x.state)).map((x) => x.m), old = p.d < M.day, link = (q) => (ctx.has(q.n) ? `<a class="m" href="${ctx.url(pathOf(q.n))}">${h(q.n)}</a>` : `<a class="m" href="${ctx.url('check/')}#${encodeURIComponent(q.n)}">${h(q.n)}</a>`);
  const mine = v.how === 'd';
  let answer, title, short;
  // --- the answer, in one or two sentences
  if (v.state === 'yes') {
    const nm = v.named, s = nm || v.since, n = days(M.day, s[1]); // the version that says so by name counts more than an open range before it
    title = v.always && !nm ? `${p.n} allows ${P}, in every version` : `${p.n} supports ${P} since version ${s[0]}`;
    answer = v.always && !nm ? `Yes. Every version of ${name} allows ${P}, and the range in the newest one, ${h(p.v)}, was written with an upper end that includes it.`
      : `Yes, since version <b>${h(s[0])}</b>, released on ${D(s[1])}, ${after(n)} ${who}.`;
    if (nm) answer += ` Before that its range had no upper end, so ${v.always ? 'every earlier version' : `everything from ${h(v.since[0])} on`} passes too.`;
    if (v.full) answer += ` Some versions before ${h(v.full[0])} are tied to certain releases of ${P} and refuse the current ${h(M.last)}.`;
    if (v.mute && !nm) answer += ` The versions right before it don't mention ${L} at all.`;
    if (v.instead) answer += ` That very version was later withdrawn by its authors, so take ${h(v.instead)} or newer.`;
    if (v.from) answer += ` It needs at least ${L} ${h(v.from)}.`;
  } else if (v.state === 'open') {
    title = `${p.n} and ${P}: allowed, but not named`;
    answer = `npm will install it, but its authors have not vouched for it. ${name} asks for ${L} ${C(v.range)}, a range with no upper end, so ${P} passes like any later version.`;
    answer += old ? ` The newest version, ${h(p.v)}, is from ${D(p.d)}, ${span(days(p.d, M.day))} older than ${P}.` : ` The newest version, ${h(p.v)}, came out on ${D(p.d)}, ${span(days(M.day, p.d))} after ${who}.`;
    if (v.from) answer += ` It needs at least ${L} ${h(v.from)}.`;
  } else if (v.state === 'part') {
    title = `${p.n} allows only some versions of ${P}`;
    answer = `Only partly. The newest version, ${h(p.v)}, allows ${P} up to ${h(v.to)}, not the current ${h(M.last)}.`;
  } else if (v.state === 'no') {
    title = `${p.n} does not allow ${P} yet`; if (p.gone || days(p.d, ctx.day) > 730) title = `${p.n} does not allow ${P}`;
    const hi = Math.max(...allowed), range = allowed.length ? ` and stops at ${L} ${hi}` : '';
    answer = allowed.length && hi > m ? `No.` : `No. The newest version, <b>${h(p.v)}</b> from ${D(p.d)}, asks for ${L} ${C(v.range)}${range}.`;
    if (v.last) answer += ` Version ${h(v.last[0])} still allowed it.`;
    if (p.gone) answer += ' Its authors have marked the package as deprecated.'; else if (old) answer += ` There has been no release since ${P} came out.`;
    if (v.ahead) answer += ` A pre-release, ${h(v.ahead[1])} (${D(v.ahead[2])}), does allow it.`;
  } else { title = `${p.n} and ${P}: the range can't be read`; answer = `Unclear. The newest version, ${h(p.v)}, asks for ${L} ${C(v.range)}, which is not a readable version range.`; }
  if (mine) answer += ` It brings its own copy as an ordinary dependency.`;
  if (title.length > 88) title = `${cut(p.n, 60)} and ${P}`;
  short = answer.replace(/<[^>]+>/g, '').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&').replace(/&quot;/g, '"');
  const t = v.state === 'odd' ? 'silent' : v.state;
  const hero = `<h1>Does ${p.n.length <= 32 ? `<span class="pkg">${h(p.n)}</span>` : h(p.n)} support ${P}?</h1><p>${answer}</p>${tile(t, p.n, v.state === 'yes' && (v.named || !v.always) ? `from ${v.instead || (v.named || v.since)[0]}` : `newest: ${p.v}`, P, { yes: 'allowed', open: 'no upper end', part: `only up to ${v.to}`, no: 'not allowed', odd: 'unreadable', silent: 'unreadable' }[v.state])}`;

  // --- all partners as a pairing chart
  const others = Object.keys(p.on).filter((x) => x !== id && x !== 'node'), rows = [id, ...others, ...(p.on.node ? ['node'] : [])].map((x) => {
    const l = p.on[x], z = l.at(-1), how = z.how === 'o' ? '<br><span class="dim">optional</span>' : z.how === 'd' ? '<br><span class="dim">own copy</span>' : '';
    const since = x === 'node' ? '' : ok(z.state) ? (z.always ? 'every version' : `${h(z.since[0])}<br><span class="dim nb">${D(z.since[1])}</span>`) : z.ahead ? `not yet; ${h(z.ahead[1])} would` : 'not yet';
    return `<tr><th scope="row">${ctx.pages.has(`${x}-${l.at(-1).m}/`) ? `<a href="${ctx.url(`${x}-${l.at(-1).m}/`)}">${LABEL[x]}</a>` : LABEL[x]}${how}</th><td data-l="Majors"><div class="pips" style="--c:${COLOR[x]}">${l.slice(-5).map((c) => pip(c.m, c.state)).join('')}</div></td><td${since ? ' data-l="Newest since"' : ' class="wide"'}><span class="c">${since}</span></td><td data-l="Asks for">${C(z.range)}</td></tr>`;
  }).join('');
  const pairs = `<h2>What version ${h(p.v)} goes with</h2><div class="scroll"><table class="stack"><thead><tr><th scope="col">Partner</th><th scope="col">Majors</th><th scope="col">Newest major since</th><th scope="col">Range it asks for</th></tr></thead><tbody>${rows}</tbody></table></div>${key}`;

  // --- the other questions, as sentences: second partner, older majors
  const more = [];
  for (const x of others.slice(0, 4)) { const z = p.on[x].at(-1), Q = `${LABEL[x]} ${z.m}`; if (x === 'typescript' && z.state !== 'no') continue;
    more.push(z.state === 'yes' ? (z.always ? `${Q} is allowed in every version.` : `${Q} is allowed since version ${h(z.since[0])} (${D(z.since[1])}).`) : z.state === 'open' ? `${Q} passes because the range ${C(z.range)} has no upper end.` : z.state === 'part' ? `Of ${Q}, only versions up to ${h(z.to)} are allowed.` : z.state === 'no' ? `${Q} is not allowed: the range is ${C(z.range)}.` : ''); }
  const gone = p.on[id].slice(0, -1).filter((x) => x.state === 'no' && x.last), byLast = new Map(); for (const x of gone.slice(-3)) byLast.set(x.last[0], [...(byLast.get(x.last[0]) || []), x]);
  const left = [...byLast.values()].map((l) => `${L} ${w.list(l.map((x) => String(x.m)))} ${l.length === 1 ? 'is' : 'are'} no longer allowed since ${h(l[0].lost[0])}. The last version that still allows ${l.length === 1 ? 'it' : 'them'} is <b>${h(l[0].last[0])}</b> (${D(l[0].last[1])}).`);
  const nodeNo = (p.on.node || []).filter((x) => x.state === 'no' && x.last).slice(-2).map((x) => `Node.js ${x.m} is out since ${h(x.lost[0])}; the last version for it is <b>${h(x.last[0])}</b>.`);
  const low = v.low && !v.always ? [`Lower numbers got it later: ${h(v.low[0])} came out on ${D(v.low[1])}.`] : [];
  const lines = (v.older || []).slice(-4).reverse().map(([a, d]) => `The ${major(a)}.x line has it too, from ${h(a)}${d ? ` (${D(d)})` : ''}.`);
  const say = [...more.filter(Boolean), ...low, ...lines, ...left, ...nodeNo];

  // --- over time
  const born = p.born > maj[0].day ? p.born : maj[0].day, from = [born, maj.at(-3)?.day || maj[0].day].sort()[0], shown = maj.slice(-4).map((x) => ({ label: `${L} ${x.m}`, born: x.day, bars: periods(p, id, x, ctx.day) })).filter((r, i, l) => r.bars.length || i === l.length - 1).reverse();
  const runs = p.runs[id].filter((r, i, l) => i || r[2] !== null || l.length === 1).slice(-10).reverse();
  const chart = `<h2>How its answer changed</h2><figure>${gantt(shown, from, ctx.day, COLOR[id], `Periods in which the newest version of ${p.n} allowed each major version of ${L}`)}<figcaption>A bar runs while the newest version of that day allowed the major version. The pin marks the day that major came out. Hatched: only because the range had no upper end.</figcaption></figure>
<div class="scroll"><table><caption>Every change to the range${p.runs[id].length > 10 ? ', last ten' : ''}</caption><thead><tr><th scope="col">From version</th><th scope="col">Released</th><th scope="col">Asks for ${L}</th></tr></thead><tbody>${runs.map((r) => `<tr><td>${h(r[0])}</td><td class="nb">${D(r[1])}</td><td>${r[2] === null ? 'nothing' : C(r[2])}${r[3] === 'o' ? ' <span class="dim">optional</span>' : r[3] === 'd' ? ' <span class="dim">own copy</span>' : ''}</td></tr>`).join('')}</tbody></table></div>`;

  // --- what to type
  const companion = id === 'react' ? ` react-dom@${m}` : '', first = names[0];
  let todo;
  if (ok(v.state)) todo = `<pre>npm install ${h(p.n)}@${v.always || v.state === 'open' ? 'latest' : `^${h(p.v)}`} ${h(first)}@${m}${companion}</pre>${!v.always && v.since && major(v.since[0]) < major(p.v) && v.state === 'yes' ? `<p>If you can't move to ${major(p.v)}.x, any version from ${h(v.full?.[0] || v.instead || (v.named || v.since)[0])} on will do.</p>` : ''}`;
  else {
    const opt = []; if (v.ahead) opt.push(`<p>Try the pre-release that allows it:</p><pre>npm install ${h(p.n)}@${h(v.ahead[1])}</pre>`);
    if (v.last) opt.push(`<p>Go back to the last version that allowed it:</p><pre>npm install ${h(p.n)}@${h(v.last[0])}</pre>`);
    if (allowed.length) opt.push(`<p>Stay on ${L} ${Math.max(...allowed)} for now:</p><pre>npm install ${h(first)}@${Math.max(...allowed)}${id === 'react' ? ` react-dom@${Math.max(...allowed)}` : ''}</pre>`);
    opt.push(`<p>Or tell npm in <code>package.json</code> to use your ${L} anyway. This silences the error. It does not make the package work, so test the parts that use it.</p><pre>"overrides": {\n  "${h(p.n)}": {\n    ${names.slice(0, id === 'react' ? 2 : 1).map((x) => `"${h(x)}": "$${h(x)}"`).join(',\n    ')}\n  }\n}</pre>`);
    todo = opt.join('');
  }
  const dep = p.gone ? `<h2>Deprecated</h2><p>The authors left this message in the registry:</p><blockquote class="quote"><p>${h(p.gone)}</p></blockquote>${ctx.named(p).length ? `<p>Packages named there that we follow: ${ctx.named(p).map((q) => `${link(q)} (${ctx.word(q, id)})`).join(', ')}.</p>` : ''}` : '';

  // --- how it compares, what it brings, who does the same job
  const c = F.count[id].at(-1), good = c.yes + c.open, lag = F.lag[id], mid = median(lag), cmp = [];
  if (v.state === 'yes' && !v.always) { const d = days(M.day, (v.named || v.since)[1]), slower = lag.filter((x) => x > d).length; cmp.push(d < 0 ? `It was ready ${span(d)} before ${P} came out; only ${w.nf(lag.filter((x) => x < 0).length)} of ${w.nf(lag.length)} packages that name it were.` : `${d ? `It took ${span(d)} after the release of ${P}.` : `It was ready on the very day ${P} came out.`} ${slower > lag.length / 2 ? `${w.pct(slower, lag.length)} of the packages that name it took longer` : `The typical package that names it took ${mid < 1 ? 'less than a day' : span(mid)}`}.`); }
  cmp.push(`Of ${w.nf(c.all)} packages that ask for ${L}, ${w.nf(good)} (${w.pct(good, c.all)}) allow ${m} in their newest version, ${w.nf(c.open)} of them only through an open range.`);
  if (p.w) cmp.push(`With about ${w.nf(p.w)} downloads a week, ${name} is number ${w.nf(p.rank)} of the ${w.nf(F.list.length)} packages we follow${v.state === 'no' ? ` and number ${w.nf(F.list.filter((q) => q.main === id && q.now.state === 'no').indexOf(p) + 1)} among those that still refuse ${P}` : ''}.`);
  cmp.push(`${w.plural(p.count, 'stable version')} since ${Y(p.born)}, the newest ${days(p.d, ctx.day) < 1 ? 'today' : `${span(days(p.d, ctx.day))} old`}.`);
  const b = F.brings(p, id), badB = b.filter((x) => x.state === 'no' || x.state === 'part'), bring = b.length ? `<h2>What it brings along</h2><p>${badB.length ? `${name} installs ${badB.length === 1 ? 'a package that does' : `${w.nf(badB.length)} packages that do`} not allow ${P}: ${w.list(badB.slice(0, 6).map((x) => `${link(x.page)} ${h(x.v)} (asks for ${h(x.asks)})`))}. ${ok(v.state) ? `For packages further down, npm only warns ("ERESOLVE overriding peer dependency") and installs them with your ${L} anyway. ${badB.length === 1 ? 'Its' : 'Their'} authors have not said yes to that.` : ''}` : `It installs ${w.plural(b.length, 'other package')} that ${b.length === 1 ? 'asks' : 'ask'} for ${L}. ${b.length === 1 ? `${link(b[0].page)} ${h(b[0].v)} allows ${m} too.` : `All of them allow ${m}: ${w.list(b.slice(0, 7).map((x) => link(x.page)).concat(b.length > 7 ? [`${b.length - 7} more`] : []))}.`}`}</p>` : '';
  const sim = v.state === 'no' || p.gone || v.state === 'part' ? F.similar(p, id) : [], alt = sim.length ? `<h2>On the same subject, and allowing ${P}</h2><ul>${sim.map(({ q, shared }) => `<li>${link(q)}, ${q.on[id].at(-1).state === 'yes' ? 'names it' : 'open range'}, about ${w.nf(q.w || 0)} downloads a week <span class="dim">(shared topics: ${shared.map(h).join(', ')})</span></li>`).join('')}</ul><p class="dim">Picked by rule: at least two uncommon topics in common, most first. Whether one can replace ${name} is for you to judge.</p>` : '';
  const kin = (p.kin || []).filter((q) => q !== p), kins = kin.length ? `<h2>Its relatives</h2><p>${w.plural(kin.length, 'other package')} under <code>${h(p.n.split('/')[0])}</code> ${kin.length === 1 ? 'gives' : 'give'} the same answer: ${w.list(kin.slice(0, 8).map(link).concat(kin.length > 8 ? [`${kin.length - 8} more`] : []))}.</p>` : '';

  const body = `${dep}${pairs}${say.length ? `<ul>${say.map((s) => `<li>${s}</li>`).join('')}</ul>` : ''}${badB.length ? bring : ''}<h2>What to type</h2>${todo}${alt}${chart}${badB.length ? '' : bring}<h2>How it compares</h2><p>${cmp.join(' ')}</p>${kins}<p class="dim">Source: <a href="https://www.npmjs.com/package/${h(p.n)}" rel="nofollow">${h(p.n)} on npm</a>. <a href="${ctx.url('about/')}">How we read it</a>.</p>`;
  return { title, desc: cut(short, 290), hero, body, partner: id, crumb: `<a href="${ctx.url(`${id}-${m}/`)}">Packages for ${P}</a>`, crumbs: [[`${P}`, `${id}-${m}/`]], answer: short };
}
