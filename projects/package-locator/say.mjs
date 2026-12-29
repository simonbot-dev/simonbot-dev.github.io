// Turns the facts about one package into sentences. Every sentence states something the package lists or the removal records say.
import { h } from '../../kit/site.mjs';
import { short } from './model.mjs';
import { runtime, typed } from './why.mjs';
const and = new Intl.ListFormat('en-US'), or = new Intl.ListFormat('en-US', { type: 'disjunction' });
export const code = (s) => `<code>${h(s)}</code>`;
export const day = (d) => new Date(`${d}T00:00:00Z`).toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric', timeZone: 'UTC' });
export const month = (d) => new Date(`${d}T00:00:00Z`).toLocaleDateString('en-US', { year: 'numeric', month: 'long', timeZone: 'UTC' });

export function sayer(x) {
  const R = Object.fromEntries(x.releases.map((r) => [r.code, r]));
  const v = (c) => (!R[c] ? c : R[c].os === 'ubuntu' ? R[c].version : R[c].version === 'sid' ? 'unstable' : R[c].dev ? 'testing' : R[c].version), os = (c) => (R[c].os === 'ubuntu' ? 'Ubuntu' : 'Debian');
  const label = (c) => `${os(c)} ${v(c)}`;
  /** ['noble', 'resolute', 'trixie'] -> "Ubuntu 24.04 and 26.04 and Debian 13" */
  const labels = (l, conj = and) => { const u = l.filter((c) => R[c].os === 'ubuntu'), d = l.filter((c) => R[c].os === 'debian'); return [u.length && `Ubuntu ${conj.format(u.map(v))}`, d.length && `Debian ${conj.format(d.map(v))}`].filter(Boolean).join(conj === and ? ' and ' : ' or '); };
  const row = (p, c) => p.rows.find((r) => r.code === c), live = x.releases.filter((r) => r.live), sup = (o) => live.filter((r) => r.os === o && !r.dev).map((r) => r.code);
  const names = (l) => and.format(l.map(code));

  /** What to type on this release, and whether that is the same thing: {cmd, exact} or null */
  const action = (p, r) => {
    if (r.is === 'here') return { cmd: `sudo apt install ${p.n}`, same: true };
    if (r.is === 'other') return { cmd: `sudo apt install ${r.by[0]}`, to: r.by[0] };
    const to = typed(p.n, r.next); return to && { cmd: `sudo apt install ${to.join(' ')}`, to: to[0], version: r.next.kind === 'family' };
  };
  /** The proof behind a successor, as one sentence */
  const proof = (p, r) => { const n = r.next; if (!n) return null; const a = n.to.map(code), one = a.length === 1;
    switch (n.kind) {
      case 'provides': return `${a[0]} states in its package data that it provides ${code(p.n)}${r.is === 'other' ? ', so apt installs it when you ask for the old name' : ''}.`;
      case 'choice': return `${a.length > 1 ? and.format(a) : a[0]} all state that they provide ${code(p.n)}, so apt leaves the choice to you.`;
      case 'several': return `${and.format(a)} each state that they replace ${code(p.n)}. They are different programs, so the choice is yours.`;
      case 'standin': return `The last ${code(p.n)} was an empty stand-in that only pulled in ${and.format(a)}.`;
      case 't64': return `${a[0]} is the same library from the same source, rebuilt when the distributions switched to 64-bit time. That is what the t64 in its name says.`;
      case 'replaces': return `${and.format(a)} ${one ? 'states' : 'state'} in ${one ? 'its' : 'their'} package data that ${one ? 'it replaces' : 'they replace'} ${code(p.n)}.`;
      case 'past': return `In ${label(n.in)}${R[n.in].live ? '' : ', a release that has ended'}, ${a[0]} still stated that it ${n.was} ${code(p.n)}. ${label(r.code)} has ${a[0]}, but its data no longer says so.`;
      case 'bare': return `The version has left the name: ${a[0]} comes from the same source and is always the version that belongs to the release.`;
      default: return isLib(p) ? `${label(r.code)} carries the same library in another version, as ${or.format(a)}. A program that asks for ${code(p.n)} was built for another release: it needs a build made for yours, the newer library alone does not satisfy it.`
        : `${label(r.code)} carries another version of the same thing: ${or.format(a)}.${n.plain ? ` ${code(n.plain)} always installs the version that belongs to the release.` : ''}`;
    } };
  const isLib = (p) => runtime(p.n);
  /** A quoted reason without Debian's shorthand at the start: "ROM; dead upstream" -> "dead upstream" */
  const reason = (w) => String(w || '').replace(/^\(From Debian\)\s*/i, '').replace(/^\s*\[?auto-cruft\]?\s*/i, '').replace(/^((ROM|RoM|RoQA|RoRM|RoRT|RoST|ROP|NBS|NVIU)\b[;,:.\s-]*)+/i, '').replace(/[;,]?\s*Debian bug #\d+.*$/i, '').replace(/[;,]?\s*LP:? ?#?\d+.*$/i, '').replace(/^https?:\S+$/, '').trim();

  /** First paragraph of a page */
  function lead(p, why) {
    const f = row(p, p.focus), o = R[p.focus].os, all = sup(o), missing = all.filter((c) => row(p, c).is !== 'here'), later = missing.filter((c) => x.releases.indexOf(R[c]) >= x.releases.indexOf(R[p.focus])), last = p.last[o], s = [];
    if (p.kind === 'new') {
      const first = (o === 'ubuntu' ? p.u : p.d)[0], back = row(p, p.focus).c;
      s.push(`<b>${code(p.n)} is not in ${labels(missing, or)}.</b> The first ${os(first)} release that has it is ${R[first].dev ? `${v(first)}, still in development` : `${v(first)}, from ${month(R[first].date)}`}.`); void back;
    } else if (f.is === 'other') s.push(`<b>${code(p.n)} is no longer a package of its own in ${labels(later, or)}.</b> apt installs ${code(f.by[0])} in its place.`);
    else if (last && !R[last.code].dev) s.push(`<b>${code(p.n)} is not in ${labels(later, or)}.</b> The last ${os(last.code)} release that had it is ${v(last.code)}${last.v ? `, with version ${h(short(last.v))}` : ''}.`);
    else s.push(`<b>${code(p.n)} is not in ${labels(missing, or)}</b>${p.u.length && o === 'debian' ? `, although Ubuntu has it` : p.d.length && o === 'ubuntu' ? ', although Debian has it' : ''}.`);
    if (o === 'debian' && row(p, 'sid')?.is === 'here') s.push('Debian unstable still has it.');
    const w = why?.debian && why.debian.whole !== false ? ['Debian removed it', why.debian] : why?.ubuntu?.[0] ? ['Ubuntu removed it', why.ubuntu[0]] : null, text = w && reason(w[1].why);
    if (w && p.kind !== 'new') s.push(`${w[0]} on ${day(w[1].day)}${text ? `, noting: “${h(text)}”` : ''}.`);
    const n = f.next; if (n && f.is !== 'other' && p.kind !== 'new') s.push(n.kind === 'family' ? `What ${label(p.focus)} has is ${code(n.to[0])}.` : n.kind === 'choice' || n.kind === 'several' ? `Several packages stand in for it: ${names(n.to)}.` : n.kind === 'past' ? `In ${label(n.in)} ${code(n.to[0])} stood in for it, and that is still there.` : `In its place: ${names(n.to)}.`);
    else if (p.kind !== 'new' && !n && f.is !== 'other') s.push('Nothing in the package lists is recorded as its successor.');
    return s.join(' ');
  }
  /** The lines apt prints on the focus release */
  function screen(p, c = p.focus) {
    const r = row(p, c), cmd = `$ sudo apt install ${p.n}`;
    if (r.is === 'other') return [cmd, `Note, selecting '${r.by[0]}' instead of '${p.n}'`];
    if (r.is === 'choice') return [cmd, `Package ${p.n} is a virtual package provided by:`, ...p.said.prov.map((b) => `  ${b.join(' ')}`), '', `E: Package '${p.n}' has no installation candidate`];
    if (r.is === 'known') return [cmd, `Package ${p.n} is not available, but is referred to by another package.`, 'This may mean that the package is missing, has been obsoleted, or', 'is only available from another source', ...(p.said.repl.length ? ['However the following packages replace it:', `  ${p.said.repl.join(' ')}`] : []), '', `E: Package '${p.n}' has no installation candidate`];
    return [cmd, `E: Unable to locate package ${p.n}`];
  }
  return { R, v, os, label, labels, row, sup, names, action, proof, reason, lead, screen, isLib, live, and, or };
}
