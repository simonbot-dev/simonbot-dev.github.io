// The checker page in the visitor's browser. Everything typed stays here: the only request is for our own data file. Text is only ever set as text, never as HTML.
import { read, present, judge, explain, one } from './checker.mjs';
const $ = (id) => document.getElementById(id), base = document.currentScript?.dataset.base || $('check').dataset.base;
let data, loading; const load = () => (loading ||= fetch(`${base}/check.json`).then((r) => { if (!r.ok) throw new Error(); return r.json(); }).then((d) => (data = d), (e) => { loading = null; throw e; }));
const el = (tag, cls, ...kids) => { const e = document.createElement(tag); if (cls) e.className = cls; e.append(...kids.filter((k) => k != null)); return e; };
const date = (d) => new Date(`${d}T00:00:00Z`).toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric', timeZone: 'UTC' });
const label = (id, m) => `${data.partners[id].label} ${m}`, link = (n) => { if (!data.pages.includes(n)) return el('b', 'm', n); const a = el('a', 'm', n); a.href = `${base}/p/${n.split('/').map(encodeURIComponent).join('/').replace(/%40/g, '@')}/`; return a; };
const HEAD = { stop: ['stands in the way', 'stand in the way'], raise: ['needs a newer version', 'need a newer version'], open: ['passes, but only because its range has no upper end', 'pass, but only because their range has no upper end'], fine: ['is fine', 'are fine'] };
function words(r) {
  const P = label(r.partner, r.major), code = (s) => el('code', '', s);
  const out = r.itself ? [r.level === 'stop' ? `${r.newest} does not allow ${P}, it asks for ` : `${r.newest} asks for `, code(r.asks), '.']
    : r.level === 'stop' ? [`The newest version, ${r.newest}, ${r.state === 'part' ? `allows ${P} only up to ${r.upTo}` : r.state === 'odd' ? 'has a range that can\'t be read' : `does not allow ${P}`}. It asks for `, code(r.asks), '.', r.last ? ` Version ${r.last} still allowed it.` : '', r.prerelease ? ` The pre-release ${r.prerelease} does allow it.` : '']
    : r.level === 'raise' ? [`Your range `, code(r.wanted), ` ends at ${r.have}, which does not allow ${P}. Go to ${r.to} or later.`]
    : r.level === 'open' ? [`Asks for `, code(r.asks), `, so ${P} passes without being named.`]
    : [r.since ? `Allows ${P} since ${r.since[0]}${r.currentSince ? `, and its newest release since ${r.currentSince[0]}` : ''}.` : `Allows ${P}.`];
  if (r.needs && r.level !== 'stop') out.push(` Needs at least ${r.needs}.`); if (r.optional) out.push(' Optional partner.'); if (r.deprecated) out.push(` Deprecated by its authors: "${r.deprecated}"`); return out;
}
function show(input) {
  const out = $('out'); out.replaceChildren(); $('goal').replaceChildren(); $('goal').hidden = true;
  if (input.kind === 'bad') { out.append(el('p', '', input.why)); return; }
  if (input.kind === 'error') { out.append(el('h2', '', 'What the message means'));
    for (const a of explain(input, data)) { const box = el('div', 'res'), line = el('p', '', link(a.package), ` ${a.version} asks for ${a.peer === 'node' ? 'Node.js' : a.peer} `, el('code', '', a.range), a.found ? `, but your project has ${a.found}.` : '.'); box.append(line);
      if (a.now) { const P = label(a.partner, a.major); box.append(el('p', '', a.now.level === 'stop' ? `Updating does not help. ` : a.now.since ? `Updating helps: ${a.package} allows ${P} since ${a.now.since[0]}. ` : a.now.newest === a.version ? '' : `The newest version, ${a.now.newest}, allows ${P}. `, ...(a.now.level === 'stop' ? words(a.now) : []))); }
      else box.append(el('p', 'dim', a.followed ? 'We have no answer for this pair.' : 'We don\'t follow this package. Its page on npm shows the newest version.')); out.append(box); }
    return; }
  const has = present(input, data), target = {}; for (const [id, m] of Object.entries(has)) target[id] = data.partners[id].majors.at(-1).m;
  if (input.node) target.node = data.partners.node.majors.at(-1).m;
  const goal = $('goal'), ids = Object.keys(target); if (!ids.length) { out.append(el('p', '', 'This project uses none of the partners we follow, so there is nothing to compare.')); return; }
  goal.hidden = false; goal.append(el('b', '', 'Going to')); const run = () => results(input, target);
  for (const id of ids) { const s = el('select', ''); for (const x of [...data.partners[id].majors].reverse().slice(0, 5)) { const o = el('option', '', `${x.m}${has[id] === x.m ? ' (you have it)' : ''}`); o.value = x.m; s.append(o); } s.value = target[id]; s.onchange = () => { target[id] = Number(s.value); run(); }; goal.append(el('label', '', `${data.partners[id].label} `, s)); }
  run();
}
function results(input, target) {
  const { results: l, unknown, quiet } = judge(input, target, data), out = $('out'); out.replaceChildren();
  const stop = new Set(l.filter((r) => r.level === 'stop').map((r) => r.package)).size, raise = new Set(l.filter((r) => r.level === 'raise').map((r) => r.package)).size;
  out.append(el('h2', '', stop ? `${stop} ${stop === 1 ? 'package stands' : 'packages stand'} in the way` : raise ? 'Nothing blocks you after some updates' : l.length ? (unknown.length ? 'Nothing we know of stands in the way' : 'Nothing stands in the way') : 'Nothing to compare'));
  for (const level of ['stop', 'raise', 'open', 'fine']) { const g = l.filter((r) => r.level === level); if (!g.length) continue; const n = new Set(g.map((r) => r.package)).size, list = el('ul', 'res'); for (const r of g) list.append(el('li', '', link(r.package), ' ', ...words(r)));
    const title = `${n} ${HEAD[level][n === 1 ? 0 : 1]}`; if (level === 'stop') out.append(list); else { const d = el('details', '', el('summary', '', title), list); d.open = level === 'raise'; out.append(d); } }
  const rest = (names, text) => { if (names.length) out.append(el('details', '', el('summary', '', `${names.length} ${text}`), el('p', 'm', names.join(', ')))); };
  rest(quiet, `${quiet.length === 1 ? 'says' : 'say'} nothing about these partners`); rest(unknown, `we don't follow, so we can't say`);
  out.append(el('p', 'dim', `Data of ${date(data.day)}. Only the packages you list yourself are checked, not the ones they install.`));
}
const go = async () => { const out = $('out'); out.replaceChildren(el('p', '', 'Loading the data…')); try { await load(); } catch { out.replaceChildren(el('p', '', 'The data file did not load. Check your connection and press the button again.')); return; } show(read($('t').value)); };
$('go').onclick = go; $('t').onpaste = () => setTimeout(go, 50); $('t').onfocus = () => load().catch(() => {});
$('file').onchange = async (e) => { const f = e.target.files[0]; if (!f) return; $('t').value = f.size > 2e6 ? '' : await f.text(); go(); };
for (const b of document.querySelectorAll('[data-example]')) b.onclick = () => { $('t').value = $(b.dataset.example).textContent.trim(); go(); };
// check/#name: the short answer for a package that has no page of its own
const byName = async () => { let n; try { n = decodeURIComponent(location.hash.slice(1)); } catch { return; } if (!n || !/^[@\w./~-]{1,214}$/.test(n)) return; try { await load(); } catch { return; }
  const out = $('out'), p = Object.hasOwn(data.p, n) ? data.p[n] : null; $('goal').hidden = true; out.replaceChildren(el('h2', '', n)); if (!p) { out.append(el('p', '', 'We don\'t follow this package.')); return; }
  out.append(el('p', '', `Newest version ${p.v}, released on ${date(p.d)}.${p.gone ? ` Deprecated by its authors: "${p.gone}"` : ''}`)); const l = el('ul', 'res');
  for (const id of Object.keys(p.runs)) for (const m of data.partners[id].majors.slice(-2).reverse()) { const r = one(data, n, null, id, m.m); if (r) l.append(el('li', '', el('b', '', `${label(id, m.m)}: `), ...words({ ...r, deprecated: null }))); } out.append(l); out.scrollIntoView({ block: 'start' }); };
addEventListener('hashchange', byName); byName();
