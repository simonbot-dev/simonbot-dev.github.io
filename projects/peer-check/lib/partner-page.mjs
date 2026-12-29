// The page of one partner major: who allows React 19, who doesn't, and how that grew.
import { h } from '../../../kit/site.mjs';
import { w, share, COLOR, tile } from './look.mjs';
import { LABEL, days, median, ok, history } from './facts.mjs';
import { pathOf, span } from './package-page.mjs';
const D = (d) => w.date(d), C = (s) => `<code>${h(s)}</code>`, short = (d) => w.date(d, { year: 'numeric', month: 'short', day: 'numeric' });

export function partnerPage(id, i, F, ctx) {
  const maj = F.majors[id], M = maj[i], L = LABEL[id], P = `${L} ${M.m}`, newest = i === maj.length - 1, node = id === 'node', next = maj[i + 1];
  const who = F.list.filter((p) => p.on[id] && (node || p.peers.includes(id))), v = (p) => p.on[id][i], c = F.count[id][i], good = c.yes + c.open;
  const link = (p) => (ctx.has(p.n) ? `<a class="m" href="${ctx.url(pathOf(p.n))}">${h(p.n)}</a>` : `<a class="m" href="${ctx.url('check/')}#${encodeURIComponent(p.n)}">${h(p.n)}</a>`), not = who.filter((p) => ['no', 'part'].includes(v(p).state)), left = not.filter((p) => v(p).last), never = not.filter((p) => !v(p).last);
  const verb = node ? 'accept' : 'allow';
  const calm = (list) => { const n = new Map(), more = new Map(), out = []; for (const p of list) { const k = p.n[0] === '@' ? p.n.split('/')[0] : null, c = (n.get(k) || 0) + 1; if (k) { n.set(k, c); if (c > 3) { more.set(k, (more.get(k) || 0) + 1); continue; } } out.push(p); } return [out, more]; }; // three of a family are enough
  const table = (all, n, cols) => { const [list, more] = calm(all), hid = [...more].sort((a, b) => b[1] - a[1]).slice(0, 6); return `<div class="scroll"><table class="stack"><thead><tr><th scope="col">Package</th>${cols.map(([t, , k]) => `<th scope="col"${k ? ` class="${k}"` : ''}>${t}</th>`).join('')}<th scope="col" class="r">Downloads a week</th></tr></thead><tbody>${list.slice(0, n).map((p) => `<tr><td>${link(p)}${p.gone ? ' <span class="dim">deprecated</span>' : ''}</td>${cols.map(([t, f]) => `<td data-l="${t}"><span class="c">${f(p)}</span></td>`).join('')}<td class="r" data-l="Downloads a week"><span>${p.w ? w.nf(p.w) : '–'}</span></td></tr>`).join('')}</tbody></table></div>${all.length > Math.min(n, list.length) ? `<p class="dim">The most downloaded of ${w.nf(all.length)}, at most three from one family${hid.length ? ` (${hid.map(([k, c]) => `${w.nf(c)} more from ${h(k)}`).join(', ')})` : ''}. All of them are in the <a href="${ctx.url('data.csv')}">data file</a>.</p>` : ''}`; };
  const ask = ['Asks for', (p) => C(v(p).range) + (v(p).state === 'part' ? `<br><span class="dim">only up to ${h(v(p).to)}</span>` : '')], ver = ['Newest version', (p) => `${h(p.v)}<br><span class="dim nb">${short(p.d)}</span>`], last = ['Last version that did', (p) => `<b>${h(v(p).last[0])}</b><br><span class="dim nb">${short(v(p).last[1])}</span>`], lost = ['Dropped in', (p) => h(v(p).lost[0])];
  const sleepy = never.filter((p) => p.d < M.day), awake = never.filter((p) => p.d >= M.day);
  let answer, body = '', title, desc;
  if (node) {
    title = `Packages that no longer run on ${P}, and their last version that does`;
    answer = `The newest versions of <b>${w.nf(not.length)}</b> of the ${w.nf(who.length)} packages we follow that name a Node.js version no longer accept ${P}. ${left.length ? `For ${w.nf(left.length)} of them, an older version still does.` : ''}`;
    if (!not.length) answer = `None of the ${w.nf(who.length)} packages we follow that name a Node.js version refuses ${P} entirely.`;
  } else if (newest) {
    title = `${P} support: which npm packages allow it and which don't`;
    answer = `<b>${w.nf(good)} of ${w.nf(c.all)}</b> packages that ask for ${L} (${w.pct(good, c.all)}) allow ${P} in their newest version. ${w.nf(c.yes)} name it, ${w.nf(c.open)} have a range with no upper end. ${w.nf(c.no)} don't allow it${c.part ? `, and ${w.nf(c.part)} accept only certain versions of it` : ''}.`;
  } else {
    title = `Staying on ${P}: packages that dropped it, and the last version that fits`;
    answer = `<b>${w.nf(left.length)} of ${w.nf(c.all)}</b> packages that ask for ${L} have left ${P} behind in their newest version. For each we know the last version that still allows it. ${w.nf(good)} (${w.pct(good, c.all)}) still allow it today.`;
  }
  desc = answer.replace(/<[^>]+>/g, '').replace(/ None of .*/, '').slice(0, 290);
  const T = newest ? [`${w.pct(good, c.all)}`, 'of packages', P, `since ${D(M.day)}`] : [`${w.nf(node ? not.length : left.length)}`, 'packages moved on', P, `since ${D(M.day)}`];
  const h1 = node ? `Which packages no longer run on ${P}?` : newest ? `Which packages support ${P}?` : `Which packages have dropped ${P}?`;
  const hero = `<h1>${h1}</h1><p>${answer}</p>${tile(newest ? 'yes' : 'no', ...T)}`;
  if (newest && !node) {
    const pts = history(who, id, M, ctx.day), at = (d) => pts.find((p) => days(M.day, p[0]) >= d), first = pts[0], half = pts.find((p) => p[1] + p[2] >= 50), lag = F.lag[id], mid = median(lag);
    if (pts.length > 2) body += `<h2>How fast it went</h2><p>On the day ${P} came out, ${Math.round(first[1] + first[2])}% of the packages allowed it, ${Math.round(first[2])}% only because their range had no upper end. ${half && half !== first ? `Half of them were there within ${pts.indexOf(half) === 1 ? 'a month' : `${pts.indexOf(half)} months`}. ` : ''}${at(180) && at(180) !== pts.at(-1) ? `Half a year later it was ${Math.round(at(180)[1] + at(180)[2])}%. ` : ''}${mid !== null ? `The typical package that names ${P} did so ${mid < 0 ? `${span(mid)} before` : mid === 0 ? 'on the day of' : `${span(mid)} after`} its release.` : ''}</p><figure>${share(pts, `Share of packages that allow ${P}, by month`)}<figcaption>Share of the packages asking for ${L} at that time whose newest version allowed ${P}. Solid: the range was written for it. Hatched: the range has no upper end.</figcaption></figure>`;
    const lost2 = who.filter((p) => ok(v(p).state)); body += `<h2>The most used packages that don't allow ${P}</h2>`;
    body += awake.length ? `<p>${w.plural(awake.length, 'package has', 'packages have')} had a release since ${P} came out and still ${awake.length === 1 ? 'does' : 'do'} not accept it, or only certain versions.</p>${table(awake, 40, [ver, ask])}` : `<p>Every package that has had a release since ${P} came out allows it, as far as we follow them.</p>`;
    if (sleepy.length) body += `<h3>No release since before ${P}</h3><p>${w.plural(sleepy.length, 'package was', 'packages were')} last released before ${P} existed, so the range can't know it. Some may be finished, some abandoned; the registry doesn't say which.</p>${table(sleepy, 40, [ver, ask])}`;
    const fresh = lost2.filter((p) => v(p).state === 'yes').map((p) => [p, v(p).named || v(p).since]).filter(([p, s]) => s[1] > M.day && days(s[1], ctx.day) < 400).sort((a, b) => (a[1][1] < b[1][1] ? 1 : a[1][1] > b[1][1] ? -1 : b[0].w - a[0].w)).slice(0, 15);
    if (fresh.length) body += `<h2>Latest arrivals</h2><div class="scroll"><table><thead><tr><th scope="col">Package</th><th scope="col">Names ${P} since</th><th scope="col">Released</th><th scope="col" class="r">After ${P}</th></tr></thead><tbody>${fresh.map(([p, s]) => `<tr><td>${link(p)}</td><td>${h(s[0])}</td><td class="nb">${short(s[1])}</td><td class="r">${span(days(M.day, s[1]))}</td></tr>`).join('')}</tbody></table></div>`;
    const big = lost2.slice(0, 60); body += `<h2>Most used packages that allow it</h2><div class="scroll"><table><thead><tr><th scope="col">Package</th><th scope="col">Allows ${P} since</th><th scope="col">How</th><th scope="col" class="r">Downloads a week</th></tr></thead><tbody>${big.map((p) => `<tr><td>${link(p)}</td><td>${v(p).always ? 'every version' : `${h(v(p).since[0])} <span class="dim nb">${short(v(p).since[1])}</span>`}</td><td>${v(p).state === 'yes' ? 'named' : 'no upper end'}</td><td class="r">${p.w ? w.nf(p.w) : '–'}</td></tr>`).join('')}</tbody></table></div>`;
  } else {
    if (left.length) body += `<h2>Left ${P}, with the last version that fits</h2><p>Install the version in bold if you have to stay on ${P} for now. It will not get new features, and usually no fixes either.</p>${table(left, 100, [last, lost, ask])}`;
    const odd = never.filter((p) => !p.gone); if (odd.length) body += `<h2>Never allowed it</h2><p>${node ? `No version of these accepts it, or only ones older than ${P} itself.` : `These jumped over ${P}, came later, or stopped before it.`}</p>${table(odd, 25, [ver, ask])}`;
    if (next) { const nx = F.count[id].slice(i + 1).at(-1); body += `<h2>Ready to move on?</h2><p>${LABEL[id]} ${maj.at(-1).m} is the newest major, released ${D(maj.at(-1).day)}. ${w.nf(nx.yes + nx.open)} of ${w.nf(nx.all)} packages (${w.pct(nx.yes + nx.open, nx.all)}) ${verb} it. ${node ? '' : `<a href="${ctx.url(`${id}-${maj.at(-1).m}/`)}">See which ones don't</a>, or <a href="${ctx.url('check/')}">check your own package.json</a>.`}</p>`; }
  }
  const nav = maj.map((x, j) => (ctx.majors[id].includes(j) ? (j === i ? `<b>${L} ${x.m}</b>` : `<a href="${ctx.url(`${id}-${x.m}/`)}">${L} ${x.m}</a>`) : null)).filter(Boolean);
  if (nav.length > 1) body += `<h2>Other versions</h2><p>${nav.join(' · ')}</p>`;
  return { title, desc, hero, body, partner: id, crumb: `<a href="${ctx.url()}">All partners</a>`, answer: answer.replace(/<[^>]+>/g, '') };
}
