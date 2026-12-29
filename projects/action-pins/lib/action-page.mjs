// One page per action.
import { h, words } from '../../../kit/site.mjs';
import { chip, sha, copy, sec, table } from './look.mjs';
import { OLD, runs, loose } from './record.mjs';
import { parse } from './version.mjs';
const w = words('en-US'), { nf, list, date, plural, pct } = w, D = (d) => (d ? `<span class="nb">${date(d, { year: 'numeric', month: 'short', day: 'numeric' })}</span>` : '–');
export const used = (r) => `${r.name}${r.path && !r.workflow ? `/${r.path}` : r.workflow ? `/${r.path}` : ''}`;
export const pin = (r, t) => `uses: ${used(r)}@${t.sha} # ${t.tag}`;
const gh = (p) => `https://github.com/${p}`;
export const REMOVED = '2026-09-23'; // github.blog, "Node 20 is no longer available in GitHub Actions"

/** Major lines in words: 'v5 and v4', but 'v2 to v9' for a long row without gaps. */
const rows = (l, wrap = (x) => x) => { const n = [...l].sort((a, b) => a - b); return n.length > 3 && n.at(-1) - n[0] === n.length - 1 ? `${wrap(`v${n[0]}`)} to ${wrap(`v${n.at(-1)}`)}` : list(n.reverse().map((x) => wrap(`v${x}`))); };
function lead(r) {
  const t = r.newest;
  if (!t) return `${h(r.name)} publishes no version numbers.${r.branch && r.heads[r.branch] ? ` To pin it, use a commit. The newest one on its main branch, <code>${h(r.branch)}</code>, is this:` : ''}`;
  const kind = r.workflow ? ' It is a reusable workflow, not a single action.' : r.using === 'node24' ? ' It is made for Node 24, the version GitHub runs today.' : OLD.test(r.using) ? ` It is still made for <span class="old">${runs(r.using)}</span>, which GitHub has removed.` : r.using === 'docker' ? ' It runs in a Docker container, so GitHub’s Node version does not matter for it.' : r.using === 'composite' ? ' It is a composite action, a list of steps that call other tools, so it has no Node version of its own.' : '';
  return `The newest version of ${h(r.name)} is <b>${h(t.tag)}</b>${t.day ? `, ${t.rel === 1 && parse(t.tag)?.parts !== 1 ? 'released on' : 'from'} ${date(t.day)}` : ''}.${kind}`;
}
function versions(r, total) {
  const shown = r.majors.length > 12 ? r.majors.filter((m, i) => i < 6 || m.n >= 3).slice(0, 12) : r.majors, rest = r.majors.length - shown.length;
  const lineRows = r.majors.length < 2 ? [] : shown.map((m) => [{ h: `<b>${h(m.tag)}</b>${m.weak ? ' <span class="old">known weakness</span>' : ''}`, c: 'v' }, { h: sha(m.sha) }, { h: D(m.day), l: 'Released' }, { h: OLD.test(m.using) ? `<span class="old">${runs(m.using)}</span>` : runs(m.using), l: 'Runtime' }, { h: m.n ? `${nf(m.n)}` : '–', c: 'r', l: 'Projects' }]);
  if (!r.majors.length) return '';
  const lag = shown.filter((m) => m.moving && !m.moving.same), gives = shown.filter((m) => m.moving?.same);
  const none = r.majors[0] && !r.majors[0].moving && r.majors.length > 1 && r.majors.some((m) => m.moving);
  const text = `${lineRows.length ? `${table(['Newest in line', 'Commit it points to', 'Released', 'Runtime', { h: 'Projects using the line', c: 'r' }], lineRows)}<p class="note">Projects: out of ${nf(total)} well-known public repositories whose workflows we read. A project that uses two lines counts in both.${rest ? ` ${plural(rest, 'older line')} with few users ${rest === 1 ? 'is' : 'are'} left out, see the data file below.` : ''}</p>` : ''}${lag.slice(0, 1).map((m) => `<p>Careful with <code>${h(m.moving.tag)}</code>: it does not point to ${h(m.tag)}, the newest version of its line, but to ${m.moving.at ? `<b>${h(m.moving.at)}</b>` : `another commit, ${sha(m.moving.sha)}`}.</p>`).join('')}${lag.length > 1 ? `<p>${list(lag.slice(1).map((m) => `<code>${h(m.moving.tag)}</code>`))} ${lag.length === 2 ? 'does' : 'do'} not point to the newest version of ${lag.length === 2 ? 'its line' : 'their lines'} either.</p>` : ''}${gives.length ? `<p>The short tag${gives.length > 1 ? 's' : ''} ${gives.every((m) => m.moving.tag === `v${m.major}`) ? rows(gives.map((m) => m.major), (x) => `<code>${x}</code>`) : list(gives.map((m) => `<code>${h(m.moving.tag)}</code>`))} point${gives.length > 1 ? '' : 's'} to the newest version of ${gives.length > 1 ? 'their lines' : 'its line'} today and will be moved with the next one.</p>` : ''}${none ? `<p>There is no short tag <code>v${r.majors[0].major}</code> yet. Whoever writes it gets an error.</p>` : ''}`;
  return text && sec(lineRows.length ? 'Every major line' : 'The short tag', text);
}
function node(r) {
  if (r.workflow || !r.majors.length) return '';
  const old = r.majors.filter((m) => OLD.test(m.using)), p = [];
  if (r.first24) p.push(`The change came with <b>${h(r.first24.tag)}</b>${r.first24.day ? ` on ${date(r.first24.day)}` : ''}. The versions below it, like ${h(r.first24.before.tag)}, were made for ${runs(r.first24.before.using)}${r.majors.some((m) => m.major < parse(r.first24.before.tag).n[0] && OLD.test(m.using) && m.using !== r.first24.before.using) ? ' or something even older' : ''}.`);
  else if (OLD.test(r.using)) p.push(`No version of ${h(r.name)} asks for Node 24 yet.${r.last ? ` The last release was on ${date(r.last)}.` : ''}`);
  if (old.length) p.push(`${OLD.test(r.using) ? 'It' : `${rows(old.map((m) => m.major))}`} still run${old.length > 1 && !OLD.test(r.using) ? '' : 's'}: since ${date(REMOVED)} GitHub starts such actions with Node 24, whatever they ask for, and prints a warning. That works as long as the code happens to get along with the newer version. Nobody promises it.`);
  return p.length ? sec('Node version', p.map((x) => `<p>${x}</p>`).join('')) : '';
}
function covers(r, link) {
  const x = loose(r); if (!x) return '';
  if (x.inner) return sec('What a pin does not cover', `<p>${x.open.length ? `${h(r.name)} calls ${x.inner.length === 1 ? 'another action' : `${nf(x.inner.length)} other actions`} itself, ${x.open.length === x.inner.length ? (x.open.length === 1 ? 'and names it by a tag' : 'all of them by a tag') : `${nf(x.open.length)} of them by a tag`}. Your pin freezes the outer action, but not ${x.open.length === 1 ? 'this one' : 'these'}:` : `${h(r.name)} calls ${x.inner.length === 1 ? 'one other action' : `${nf(x.inner.length)} other actions`} itself and pins ${x.inner.length === 1 ? 'it' : 'every one of them'} to a full commit. If you pin it as well, nothing in this chain can change unnoticed.`}</p><ul class="cols">${(x.open.length ? x.open : x.inner).slice(0, 12).map((i) => `<li>${link(i)}</li>`).join('')}</ul>${x.open.length ? '<p>GitHub’s lockfile covers such inner actions too, a pin in the workflow does not.</p>' : ''}`);
  if (x.image && !x.fixed) return sec('What a pin does not cover', `<p>The action starts the container image <code>${h(x.image)}</code>, named without a digest. Your pin freezes the action’s own files, but the image behind that name can be replaced.</p>`);
  if (x.image) return sec('What a pin covers', '<p>The action starts a container image that is itself named by its digest. With your pin on top, the code that runs is fixed.</p>');
  return sec('What a pin does not cover', '<p>The container is built from the action’s own files on every run. The pin freezes those files. Whatever the build downloads along the way is not frozen by it.</p>');
}
function projects(r, total) {
  const u = r.use; if (!u || u.n < 4) return '';
  const known = r.majors.filter((m) => m.n), max = Math.max(1, ...known.map((m) => m.n), u.majors.branch || 0), cur = r.majors[0]?.n || 0, behind = known.slice(1).reduce((n, m) => n + m.n, 0);
  const bars = known.slice(0, 7).map((m) => `<div class="bar"><span class="m">v${m.major}</span><i${OLD.test(m.using) ? ' class="o"' : ''} style="width:${Math.max(1, Math.round(m.n / max * 100))}%"></i><span>${nf(m.n)}${OLD.test(m.using) ? ` · ${runs(m.using)}` : ''}</span></div>`).join('') + (u.majors.branch ? `<div class="bar"><span>branch</span><i style="width:${Math.max(1, Math.round(u.majors.branch / max * 100))}%"></i><span>${nf(u.majors.branch)}</span></div>` : '');
  const s = u.sha / u.n, how = s >= 0.75 ? 'Most of them pin it' : s >= 0.5 ? 'More than half pin it' : s >= 0.25 ? 'A minority pins it' : u.sha ? 'Few pin it' : 'None of them pins it';
  return sec('How well-known projects use it', `<p>${plural(u.n, 'project')} of ${nf(total)} use${u.n === 1 ? 's' : ''} it. ${how} to a full commit${u.sha ? `: ${nf(u.sha)} of ${nf(u.n)}` : ''}.${known.length > 1 && r.newest ? ` ${cur >= behind ? `The current line, v${r.majors[0].major}, is ahead of all older ones together.` : `Older lines are still in more projects than v${r.majors[0].major}.`}` : ''}</p>${known.length + (u.majors.branch ? 1 : 0) > 1 ? bars : ''}${r.newest && u.majors['?'] >= Math.max(3, u.n * 0.05) ? `<p>${plural(u.majors['?'], 'project')} pin${u.majors['?'] === 1 ? 's' : ''} a commit that belongs to none of the versions we know. Mostly that is a commit from a branch.</p>` : ''}${known.some((m) => OLD.test(m.using)) && known.some((m) => !OLD.test(m.using)) ? '<p class="note">Red: made for a Node version that GitHub has removed.</p>' : ''}`);
}
function rhythm(r) {
  if (r.archived || r.gone || !r.last) return '';
  const every = r.gap === null ? '' : r.gap <= 2 ? ' Usually only a day or two lies between them.' : ` Half of the gaps between them are ${plural(r.gap, 'day')} or shorter.`;
  return sec('How often it changes', r.year === 1 ? `<p>One day with a new version in the last twelve months, ${date(r.last)}. A pin stays current for a long time.</p>` : r.year ? `<p>New versions came out on ${r.year >= 24 ? "at least " : ""}${plural(r.year, 'day')} in the last twelve months, the latest on ${date(r.last)}.${every} ${r.year > 24 ? 'A pin made by hand is out of date within weeks here. Let Dependabot or Renovate move it.' : r.year > 5 ? 'Looking at the pin every month or two is enough.' : 'A pin stays current for a long time.'}</p>` : `<p>No new version in the last twelve months. The latest is from ${date(r.last)}.${r.pushed ? ` The last change to the code was on ${date(r.pushed)}.` : ''}</p>`);
}
function weak(r) {
  if (!r.weak.length) return '';
  const open = r.weak.filter((x) => x.newest);
  return sec('Known weaknesses', `<p>${open.length ? `<span class="old">The newest version is affected by ${plural(open.length, 'entry', 'entries')} in GitHub’s advisory database.</span>` : `GitHub’s advisory database has ${plural(r.weak.length, 'entry', 'entries')} for it. ${r.weak.some((x) => x.newest === null) ? '' : `${h(r.newest?.tag || 'The newest version')} is not affected.`}`}</p>${table(['Entry', 'Affected', 'Fixed in', 'Published'], r.weak.slice(0, 12).map((x) => [{ h: `<a href="https://github.com/advisories/${h(x.id)}">${h(x.cve || x.id)}</a><br>${h(x.text)}` }, { h: `<span class="m">${h(x.range)}</span>`, l: 'Affected:' }, { h: `<span class="m">${h(x.fixed || 'no fix named')}</span>`, l: 'Fixed in:' }, { h: D(x.day) }]))}`);
}
function moves(r, since) {
  const odd = r.moves.filter((e) => !r.moving.has(e.tag) && parse(e.tag) && e.now), gone = r.moves.filter((e) => !e.now), out = [];
  for (const e of odd) out.push(`Until ${date(e.day)} the tag <code>${h(e.tag)}</code> pointed to ${sha(e.old)}. Now it points to ${sha(e.now)}. Version tags like this one are normally never moved. There can be a harmless reason, but look before you update.`);
  for (const e of gone) out.push(`The tag <code>${h(e.tag)}</code>, which pointed to ${sha(e.old)}, was gone on ${date(e.day)}.`);
  const safe = r.immutable ? `GitHub marks the release ${h(r.newest.tag)} as immutable: its tag cannot be moved any more.` : '';
  if (!out.length) return { text: `${safe || `Since ${date(since)} we compare every version tag of ${h(r.name)} with the day before. None has been moved to another commit so far.`}`, any: false };
  return { text: `${out.map((x) => `<p>${x}</p>`).join('')}${safe ? `<p>${safe}</p>` : ''}`, any: true };
}
export function actionPage(r, { total, since, day, find, url }) {
  const t = r.newest, link = (use) => { const m = use.match(/^([^/]+\/[^/@]+)([^@]*)@(.+)$/), x = m && find(m[1].toLowerCase()), short = m && /^[0-9a-f]{40}$/i.test(m[3]) ? m[3].slice(0, 7) : m?.[3]; return m ? `${x ? `<a href="${url(x.url)}">` : ''}<span class="m">${h(m[1] + m[2])}</span>${x ? '</a>' : ''} <span class="note">${h(short)}</span>` : `<span class="m">${h(use)}</span>`; };
  const head = t?.sha || r.heads[r.branch], alert = [];
  if (r.gone) alert.push(`<b>This repository can no longer be found on GitHub.</b> Workflows that use it fail. What you see below is what we last knew, from ${date(r.gone)}.`);
  if (r.archived) alert.push(`<b>Its owners archived this repository on ${date(r.archived)}.</b> It still works, but nothing in it will be repaired any more, not even security problems.`);
  if (r.was.length) alert.push(`It used to be called ${list(r.was.map((x) => `<code>${h(x)}</code>`))}. The old name still works for as long as nobody else registers it. Better write the new one.`);
  const mv = moves(r, since), short = t && r.majors[0]?.moving?.same ? r.majors[0].moving.tag : null;
  const branches = Object.entries(r.heads).filter(([b]) => b !== r.branch || !t).filter(([, s]) => s);
  const what = (r.detail?.desc || r.about).slice(0, 260), parts = Object.entries(r.use?.paths || {}).filter(([p, n]) => p && n > 1);
  const body = `<h1>${h(r.name)}</h1><p class="lead">${lead(r)}</p>${what ? `<p class="note">Its makers describe it like this: “${h(what)}”</p>` : ''}${head ? chip(head, r.name, t?.tag || r.branch, t ? runs(r.using).replace('–', '') : '') : ''}${head ? copy(t ? pin(r, t) : `uses: ${used(r)}@${head} # ${r.branch}`) : ''}${short ? copy(`uses: ${used(r)}@${short}`, true) : ''}<p class="note">${short ? `The first line always runs exactly this code. The second follows every new ${h(short)} version by itself. ` : ''}Read from the repository on <!--day-->${date(r.day)}<!--/day-->.${r.lastRel ? ` ${h(t.tag)} has a tag but no release page. The newest version with one is ${h(r.lastRel)}.` : ''}</p>${alert.length ? `<div class="warn">${alert.map((x) => `<p>${x}</p>`).join('')}</div>` : ''}
${parts.length ? sec('Its parts', `<p>${r.path ? 'It has no main action, only parts. The ones we meet most' : 'Besides the main action it has parts of its own. The ones we meet most'}: ${list(parts.slice(0, 6).map(([p, n]) => `<code>${h(p)}</code> (${plural(n, 'project')})`))}. All of them share the same version and commit.</p>`) : ''}
${versions(r, total)}${branches.length ? sec(t ? 'Branches people use' : 'Branches and their commits', `${table(['Branch', 'Commit today', { h: 'Projects', c: 'r' }], branches.map(([b, s]) => [{ h: `<b>${h(b)}</b>`, c: 'v' }, sha(s), { h: nf(r.use?.refs[b] || 0), c: 'r', l: 'Projects' }]))}<p>A branch moves with every change its owners push. Whoever writes the branch name runs new code without noticing.</p>`) : ''}
${node(r)}${weak(r)}${covers(r, link)}${projects(r, total)}${rhythm(r)}${mv.any ? sec('Tags that were moved', mv.text) : t ? sec('Can the tag be moved?', `<p>${mv.text}</p>`) : ''}
${r.near.length ? sec('Often in the same workflows', `<ul class="cols">${r.near.map((x) => `<li><a class="m" href="${url(x.url)}">${h(x.name)}</a> <span class="note">${h(x.newest?.tag || '')}</span></li>`).join('')}</ul>`) : ''}
${sec('Look it up yourself', `<p><code>git ls-remote https://github.com/${h(r.name)} ${t ? `"refs/tags/${h(t.tag)}*"` : h(r.branch || '')}</code></p><p>${t ? 'If two lines come back, the one ending in <code>^{}</code> is the commit. ' : ''}The <a href="${gh(r.name)}">repository on GitHub</a> has ${t ? 'the release notes' : 'the code'}. This page as data: <a href="${url(`${r.url}data.json`)}">JSON</a>.</p>`)}`;
  const title = t ? `${r.name} ${t.tag}: newest version and commit SHA` : `${r.name}: commit SHA to pin`;
  return { title: title.length <= 90 ? title : `${r.name} ${t?.tag || ''}`.slice(0, 90), desc: t ? `${r.name} ${t.tag}${t.day ? ` of ${date(t.day)}` : ''}, with the full commit SHA ready to copy, every major version, its Node version and how ${nf(r.n)} well-known projects use it.` : `${r.name} has no version numbers. Here is the full commit SHA to pin today, its branches and how ${nf(r.n)} well-known projects use it.`, body };
}
