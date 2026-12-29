// Puts the checker on the page. Only textContent, never HTML: the pasted text is not ours.
import { check } from './check.mjs';
const $ = (i) => document.getElementById(i), out = $('out'), box = $('in'), el = (t, c, s) => { const e = document.createElement(t); if (c) e.className = c; if (s) e.textContent = s; return e; };
let list; const load = () => (list ||= fetch(out.dataset.list).then((r) => { if (!r.ok) throw new Error(); return r.json(); }).catch((e) => { list = null; throw e; }));
box.addEventListener('focus', () => load().catch(() => {}), { once: true });
const word = { bad: 'Look at this', warn: 'Can be better', ok: 'Good', unknown: 'Unknown', skip: 'Nothing to do' }, order = ['bad', 'warn', 'unknown', 'ok', 'skip'];
$('f').addEventListener('submit', async (e) => {
  e.preventDefault(); out.replaceChildren(el('p', 'note', 'Checking …')); let data;
  try { data = await load(); } catch { out.replaceChildren(el('p', '', 'The list of versions could not be loaded. Try again in a moment.')); return; }
  const r = check(box.value, data, new FormData(e.target).get('mode')), parts = [];
  if (!r.found.length) { out.replaceChildren(el('p', '', 'There is no line with “uses:” and an action in this text. Paste the whole workflow file, including its line breaks.')); return; }
  const n = (l) => r.found.filter((f) => f.level === l).length, h2 = el('h2', '', `${r.found.length} ${r.found.length === 1 ? 'use' : 'uses'}, ${n('bad') + n('warn')} to look at`); h2.tabIndex = -1; parts.push(h2);
  const ul = el('ul', 'res');
  for (const f of r.found.slice().sort((a, b) => order.indexOf(a.level) - order.indexOf(b.level) || a.line - b.line)) {
    const li = el('li'), p = el('p'); p.append(el('span', `lv ${f.level === 'warn' ? 'warn0' : f.level}`, word[f.level]), ` · line ${f.line} · `);
    if (f.name) { const a = el('a', 'm', f.name); a.href = `${out.dataset.base}${f.key}/`; p.append(a); if (f.is) p.append(` ${f.is}`); } else p.append(el('code', '', f.value));
    li.append(p); for (const s of f.notes) li.append(el('p', '', s)); if (f.now) { const c = el('p'); c.append('New line: ', el('code', '', f.now.trim())); li.append(c); } ul.append(li);
  }
  parts.push(ul);
  if (r.changed) {
    const h = el('h2', '', `Your file with ${r.changed} ${r.changed === 1 ? 'line' : 'lines'} changed`), t = el('textarea'), b = el('button', 'go', 'Copy the file'); t.readOnly = true; t.value = r.text; t.setAttribute('aria-label', 'The changed workflow'); b.type = 'button';
    b.addEventListener('click', () => navigator.clipboard.writeText(r.text).then(() => { b.textContent = 'Copied'; setTimeout(() => { b.textContent = 'Copy the file'; }, 1600); }, () => t.select())); parts.push(h, t, b, el('p', 'note', `Versions from ${data.day}. Read the release notes before you move to another major line.`));
  } else parts.push(el('p', '', 'Nothing to change in the file.'));
  out.replaceChildren(...parts); h2.focus();
});
