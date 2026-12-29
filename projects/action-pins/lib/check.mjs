// The checker: reads a workflow, says what is old or odd, and writes the pinned version of it. Runs in the visitor's browser and in the access for assistants.
// It only compares text with a list of versions. It never calls anybody.
import { parse, cmp, lines, affected } from './version.mjs';
import { usesIn, commentVersion } from './uses.mjs';
/** data = check.json: {day, alias, a: {key: {n: name, l: newest tag, x: archived day, g: gone day, t: [[tag, commit, runtime if old, 1 if only a trial]], b: {branch: commit}, w: [[range, name of the weakness, fixed in]]}}}
 *  mode 'same': stay in the major line that is written there. mode 'newest': move to the newest version. */
const same0 = (a, b) => a[1] === b[1];
export function check(text, data, mode = 'same') {
  const rows = String(text).split(/\r?\n/), found = [], old = /^node(12|16|20)$/;
  for (const u of usesIn(text)) {
    const r = { line: u.line + 1, value: u.value, notes: [], level: 'ok' }, say = (level, s) => { r.notes.push(s); if (level === 'bad' || (level === 'warn' && r.level === 'ok')) r.level = level; };
    found.push(r);
    if (u.local) { r.level = 'skip'; r.notes.push('A file in your own repository, nothing to pin.'); continue; }
    if (u.docker) { r.level = 'skip'; r.notes.push('A container image. Pin it by its sha256 digest instead, which this page does not know.'); continue; }
    const k = `${u.owner}/${u.repo}`.toLowerCase(), key = data.alias[k] || k, a = data.a[key]; r.key = key;
    if (!a) { r.level = 'unknown'; r.notes.push('Not among the actions this site follows, so nothing is said about it.'); continue; }
    r.name = a.n;
    if (key !== k) say('warn', `The repository is now called ${a.n}.`);
    if (a.g) say('bad', 'This repository can no longer be found on GitHub.');
    if (a.x) say('warn', `Archived by its owners on ${a.x}: no more fixes.`);
    const byTag = new Map(a.t.map((t) => [t[0], t])), line = new Map(lines(a.t.filter((t) => !t[3]).map((t) => t[0])).map((l) => [l.major, l.tag])), newest = byTag.get(a.l);
    let have = null; // the version that is really used today
    if (u.sha) {
      const same = a.t.filter((t) => t[1] === u.ref.toLowerCase()).sort((x, y) => cmp(y[0], x[0]) || y[0].length - x[0].length), full = same.filter((t) => parse(t[0]));
      have = full[0] || same[0] || null; const says = commentVersion(u.comment);
      if (!have) { r.level = 'unknown'; r.notes.push('Pinned, but this commit belongs to none of the versions we follow. It can be an old version, a commit from a branch, or a mistake. Look at it by hand.'); if (says && !byTag.has(says)) r.notes.push(`The comment says ${says}.`); }
      else { r.is = have[0]; if (says) { const x = parse(says).n, y = parse(have[0])?.n; if (y && !x.every((v, i) => v === (y[i] ?? 0))) say('bad', `The comment says ${says}, but this commit is ${have[0]}.`); } }
    } else {
      have = byTag.get(u.ref) || null;
      if (have) { const v = parse(u.ref); r.is = u.ref; say('warn', v && line.get(v.n[0]) === u.ref ? 'A tag can be moved to other code at any time.' : v ? 'A tag, not a commit: what it points to can change.' : 'A name, not a version: what it points to can change.'); }
      else if (Object.hasOwn(a.b, u.ref)) { r.is = u.ref; say('warn', `${u.ref} is a branch. Every change its owners push runs in your workflow at once.`); have = null; }
      else { say('warn', `We know no tag called ${u.ref} here. It can be an old one that we do not follow.`); }
    }
    const v = have && parse(have[0]), start = v || parse(u.ref) || (u.sha && commentVersion(u.comment) && parse(commentVersion(u.comment))) || null;
    const full = v && (v.parts > 1 ? have[0] : a.t.filter((t) => t[1] === have[1] && parse(t[0])?.parts > 1).map((t) => t[0]).sort(cmp).at(-1)) || have?.[0], hit = full ? (a.w || []).filter((w) => affected(full, w[0])) : [];
    if (hit.length) { const l = v && line.get(v.n[0]); say('bad', `Known weakness${hit.length > 1 ? 'es' : ''}: ${hit.map((w) => `${w[1]}${w[2] ? `, fixed in ${w[2]}` : ', no fix named'}`).join('; ')}.${l && hit.some((w) => affected(l, w[0])) ? ' No version of this line is free of it.' : ''}`); }
    if (have && old.test(have[2])) say('warn', `Made for Node ${have[2].slice(4)}, which GitHub removed. It is run with Node 24 instead, which its makers never promised to work.`);
    if (newest && v && cmp(newest[0], have[0]) > 0 && v.n[0] < parse(newest[0]).n[0]) say('warn', `${newest[0]} is out.`);
    else if (newest && v && u.sha && cmp(newest[0], have[0]) > 0) say('warn', `${newest[0]} is out in the same line.`);
    const to = mode === 'newest' ? newest : byTag.get(line.get(start?.n[0])) || (start ? null : newest);
    if (to && !(v && !same0(to, have) && cmp(to[0], have[0]) < 0) && !(u.sha && have && to[1] === have[1] && commentVersion(u.comment) && r.level !== 'bad') && !(u.sha && !have)) {
      const said = commentVersion(u.comment), rest = said ? u.comment.replace(said, to[0]) : [to[0], u.comment].filter(Boolean).join(' ');
      r.to = to[0]; r.sha = to[1]; r.now = `${u.pre}${u.quote}${u.owner}/${u.repo}${u.path ? `/${u.path}` : ''}@${to[1]}${u.quote} # ${rest}`; rows[u.line] = r.now;
    }
    if (!r.notes.length) r.notes.push(u.sha ? 'Pinned to the newest commit of its line.' : 'Fine.');
  }
  return { found, text: rows.join('\n'), changed: found.filter((r) => r.now).length };
}
