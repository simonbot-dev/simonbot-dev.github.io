// Turns the raw record of one action into what the pages say about it. No HTML here.
import { parse, cmp, lines, movingTags, majorOf, affected } from './version.mjs';
export const OLD = /^node(12|16|20)$/;
export const runs = (u) => (/^node/.test(u || '') ? `Node ${u.slice(4)}` : u === 'docker' ? 'Docker' : u === 'composite' ? 'Composite' : '–');
const days = (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / 864e5);
/** key: owner/name in lower case. a: record of actions.json. u: sums of usage.json. adv: advisories. moves: diary events of this action. */
export function derive(key, a, u, adv, moves, day) {
  const tags = a.tags.map(([tag, sha, date, using, released]) => ({ tag, sha, day: date, using: using === '-' ? '' : using || '', rel: released })), by = new Map(tags.map((t) => [t.tag, t])), names = tags.map((t) => t.tag), moving = movingTags(names);
  const newest = a.latest ? by.get(a.latest) : null, stable = names.filter((t) => parse(t) && !parse(t).pre && !moving.has(t) && (by.get(t).rel !== 2 || t === a.latest)).sort(cmp), workflow = a.path.startsWith('.github/workflows/');
  const majors = (newest && parse(newest.tag)?.n[0] < 1000 ? lines(names, new Set(stable)) : []).filter((l) => l.major <= majorOf(newest.tag)).map((l) => {
    const t = l.major === majorOf(newest.tag) ? newest : by.get(l.tag), m = tags.find((x) => moving.has(x.tag) && parse(x.tag).parts === 1 && parse(x.tag).n[0] === l.major);
    return { ...t, major: l.major, moving: m && { tag: m.tag, same: m.sha === t.sha, at: tags.find((x) => x.sha === m.sha && x.tag !== m.tag && !moving.has(x.tag) && parse(x.tag))?.tag || null, sha: m.sha }, n: u?.majors[`v${l.major}`] || 0 };
  });
  // the first version made for Node 24: only when we also know the one before it
  let first24 = null; for (let i = 1; i < stable.length; i++) { const x = by.get(stable[i]), y = by.get(stable[i - 1]); if (x.using === 'node24' && OLD.test(y.using)) { first24 = { ...x, before: y }; break; } }
  const all = [...new Set([...a.releases, ...stable.map((t) => by.get(t)).filter((t) => t.day && (parse(t.tag).parts > 1 || t.rel === 1)).map((t) => t.day)])], year = all.filter((d) => days(d, day) <= 365).sort(), gaps = year.slice(1).map((d, i) => days(year[i], d)).sort((x, y) => x - y);
  const weak = adv.filter((x) => x.key === key || x.key.startsWith(`${key}/`) || a.was?.includes(x.key)).map((x) => ({ ...x, newest: newest ? affected(newest.tag, x.range) : null }));
  for (const m of majors) m.weak = weak.filter((x) => affected(m.tag, x.range)).length;
  return { key, name: a.name, owner: a.name.split('/')[0], short: a.name.split('/')[1], was: a.was || [], about: a.about || '', archived: a.archived, gone: a.gone || null, branch: a.branch, heads: a.heads || {}, path: a.path, workflow, day: a.day, tags, newest, majors, moving, first24,
    using: newest?.using || a.detail?.using || '', detail: a.detail || null, immutable: a.immutable, lastRel: newest && !newest.rel && !tags.some((t) => t.sha === newest.sha && t.rel) ? stable.filter((t) => by.get(t).rel === 1).at(-1) || null : null, pushed: a.pushed, year: year.length, gap: gaps.length > 1 ? gaps[gaps.length >> 1] : null, last: all.sort().at(-1) || null,
    weak, moves, use: u || null, n: u?.n || 0, share: u ? u.sha / u.n : 0 };
}
/** What a composite or container action runs that the pin does not cover. */
export function loose(r) {
  const d = r.detail; if (!d) return null;
  if (d.using === 'docker') { const m = d.image.match(/^docker:\/\/(.+)$/); return m ? { image: m[1], fixed: /@sha256:[0-9a-f]{64}$/.test(m[1]) } : d.image ? { image: null } : null; }
  if (d.using !== 'composite' || !d.inner.length) return null;
  const fixed = d.inner.filter((x) => /@([0-9a-f]{40})$/i.test(x) || /@sha256:/.test(x)); return { inner: d.inner, fixed: fixed.length, open: d.inner.filter((x) => !fixed.includes(x)) };
}
