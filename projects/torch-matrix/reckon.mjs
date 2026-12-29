// Install lines that passed the test, and what packages demand.
import { cmp, fits } from './lib.mjs';
import { args } from './model.mjs';
/** Lines of one torch and build: [{set, form, where: {system: [Pythons]}}], the one that covers most first. Only lines whose oldest and newest tested Python passed. */
export function groups(m, tested, t, b) {
  const out = new Map();
  for (const [sys, pys] of Object.entries(t.builds[b].sys)) {
    if (b !== 'pypi' && sys.startsWith('mac')) continue; const by = new Map();
    for (const py of pys.filter((p) => /^3\.\d+$/.test(p) && cmp(p, '3.7') >= 0)) { const set = m.set(t.v, b, sys, py), k = args(set, b); if (!by.has(k)) by.set(k, { set, pys: [] }); by.get(k).pys.push(py); }
    for (const [k, g] of by) {
      const res = new Map(g.pys.map((p) => [p, tested[`${k} ${sys} ${p}`]?.[0]])), ends = [res.get(g.pys[0]), res.get(g.pys.at(-1))], clean = ends.every((x) => x && x !== 'no') && ends[0] === ends[1];
      for (const p of g.pys) { const f = res.get(p) || (clean ? ends[0] : null); if (!f || f === 'no') continue; const id = `${f} ${k}`; if (!out.has(id)) out.set(id, { set: g.set, form: f, where: {}, src: g.pys.some((q) => tested[`${k} ${sys} ${q}`]?.[2] === 'src') }); (out.get(id).where[sys] ??= []).push(p); }
    }
  }
  const size = (g) => Object.values(g.where).flat().length; return [...out.values()].sort((a, c) => c.set.length - a.set.length || (a.form === 'extra') - (c.form === 'extra') || size(c) - size(a));
}
/** Releases of a package, oldest first, without withdrawn ones; dates never run backwards for the newest. */
export const demands = (rel) => { const l = Object.entries(rel).filter(([, x]) => !x.yanked).map(([v, x]) => ({ v, ...x })).sort((a, b) => cmp(a.v, b.v)); const i = l.findIndex((x) => x.need); return i < 0 ? [] : l.slice(i); };
/** Newest release that accepts torch v of day `born`. A release that names no version says nothing, so it does not count.
 *  Nor does an old release with an open-ended demand (">=2.1") when that torch came out later and newer releases refuse it: its authors could not know. */
export const accepts = (rel, v, born) => { const r = rel.findLast((x) => x.need && fits(v, x.need)); return !r || (r !== rel.at(-1) && r.day < born && !/==|~=|</.test(r.need)) ? null : r; };
/** "<3,>=2.6" → "2.6 or later, below 3" */
export const spec = (n) => { if (!n) return ''; const w = { '==': '', '>=': '', '<': 'below ', '<=': 'up to ', '!=': 'not ', '~=': '', '>': 'above ', '===': '' }, l = n.split(',').sort((a, b) => '~=><!'.indexOf(a[0]) - '~=><!'.indexOf(b[0])).map((c) => { const m = /^([=!<>~]+)(.*)$/.exec(c), v = m[2].replace(/a0$|\.dev0$/, ''); return m[1] === '>=' ? `${v} or later` : m[1] === '~=' ? `${v} or a later ${v.split('.').slice(0, -1).join('.')}` : `${w[m[1]]}${v}`; }); return l.join(', '); };
