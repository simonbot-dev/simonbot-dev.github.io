// Turns the stored data into everything the pages, the checker file and the lists need. No HTML here.
import { verdict, allows, ok, onDay, pick, asksAt, major } from './model.mjs';
import { PARTNERS, NODE } from './partners.mjs';
export const ALL = [...PARTNERS, NODE], LABEL = Object.fromEntries(ALL.map((p) => [p.id, p.label])), NAMES = Object.fromEntries(ALL.map((p) => [p.id, p.names]));
export const days = (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / 864e5);
export const median = (l) => { const s = [...l].sort((a, b) => a - b); return s.length ? s[Math.floor((s.length - 1) / 2)] : null; };
const KEYWORD = { eslintplugin: 'eslint', eslintconfig: 'eslint', reactjs: 'react', nextjs: 'next', vuejs: 'vue' };

/** partners.json and the packages in, one enriched list out. */
export function facts(partners, packages) {
  const majors = Object.fromEntries(ALL.map((p) => [p.id, partners[p.id].majors])), top = Object.fromEntries(ALL.map((p) => [p.id, majors[p.id].at(-1)]));
  const by = new Map(packages.map((p) => [p.n, p]));
  for (const p of packages) {
    p.on = {}; // partners the newest version asks for, with a verdict per major
    for (const { id } of ALL) { if (p.runs[id]?.at(-1)[2] == null) continue; p.on[id] = majors[id].map((m) => ({ m: m.m, ...verdict(p, id, m) })); }
    p.peers = PARTNERS.filter((x) => p.on[x.id] && p.runs[x.id].at(-1)[3] !== 'd').map((x) => x.id);
    p.main = mainPartner(p); if (p.main) p.now = p.on[p.main].at(-1);
  }
  const list = packages.filter((p) => p.main).sort((a, b) => (b.w || 0) - (a.w || 0) || (a.n < b.n ? -1 : 1)); list.forEach((p, i) => { p.rank = i + 1; });
  // How long did packages take, per partner's newest major? Only those that name it and did so after its release.
  const lag = {}; for (const { id } of PARTNERS) { const m = top[id]; lag[id] = list.filter((p) => p.on[id]).map((p) => { const v = p.on[id].at(-1), s = v.named || v.since; return v.state === 'yes' && s ? days(m.day, s[1]) : null; }).filter((d) => d !== null); }
  const count = {}; for (const { id } of ALL) count[id] = majors[id].map((m, i) => { const c = { m: m.m, yes: 0, open: 0, part: 0, no: 0, odd: 0, all: 0 }; for (const p of list) { if (id !== 'node' && !p.peers.includes(id)) continue; const v = p.on[id]?.[i]; if (v) { c[v.state]++; c.all++; } } return c; });
  // Packages that share rare topics, for "others on the same subject"
  const topic = new Map(); for (const p of list) for (const k of new Set(p.kw.map((k) => KEYWORD[k] || k))) { if (!topic.has(k)) topic.set(k, []); topic.get(k).push(p); }
  const similar = (p, id, n = 5) => { const score = new Map(); for (const k of p.kw) { const l = topic.get(k); if (!l || l.length > 45 || l.length < 2) continue; for (const q of l) if (q !== p && !q.gone && q.on[id] && ok(q.on[id].at(-1).state)) score.set(q, (score.get(q) || 0) + 1 / Math.sqrt(l.length)); }
    const shared = (q) => q.kw.filter((k) => p.kw.includes(k) && (topic.get(k)?.length ?? 99) <= 45); return [...score].filter(([q]) => shared(q).length >= 2).sort((a, b) => b[1] - a[1] || b[0].w - a[0].w).slice(0, n).map(([q]) => ({ q, shared: shared(q).slice(0, 3) })); };
  // What does a package install that itself asks for the same partner?
  const brings = (p, id) => Object.entries(p.deps).map(([d, range]) => { const q = by.get(d); if (!q?.runs[id]) return null; const v = pick(q, range); if (!v) return null; const a = asksAt(q, id, v); if (!a?.[2] || a[3] === 'd') return null; return { n: d, range, v, asks: a[2], state: allows(a[2], top[id]).s, page: q }; }).filter(Boolean);
  // Packages that are released together ask for the same things. One signature = same scope and same answers.
  const kin = new Map(); for (const p of list) { const scope = p.n.startsWith('@') ? p.n.split('/')[0] : null; if (!scope) continue; const k = `${scope}|${p.main}|${p.peers.join()}|${p.runs[p.main].at(-1)[2]}|${p.now.state}`; if (!kin.has(k)) kin.set(k, []); kin.get(k).push(p); p.kin = kin.get(k); }
  return { majors, top, by, list, lag, count, similar, brings };
}
/** The partner a page is mainly about: the one in the name, else the most defining one. */
function mainPartner(p) {
  if (!p.peers.length) return null; if (p.peers.length === 1) return p.peers[0]; const n = p.n.toLowerCase();
  const inName = { eslint: /eslint/, next: /(^|[^a-z])next([^a-z]|$)/, vue: /vue|nuxt/, svelte: /svelte/, angular: /angular|^@ng/, vite: /vite(?!st)/, vitest: /vitest/, webpack: /webpack/, tailwindcss: /tailwind/, babel: /babel/, rollup: /rollup/, react: /react/ };
  for (const id of ['eslint', 'next', 'babel', 'vitest', 'react', 'vue', 'svelte', 'angular', 'tailwindcss', 'webpack', 'rollup', 'vite']) if (p.peers.includes(id) && inName[id].test(n)) return id;
  for (const id of ['react', 'angular', 'vue', 'svelte', 'next', 'eslint', 'tailwindcss', 'vite', 'webpack', 'babel', 'rollup', 'vitest', 'typescript']) if (p.peers.includes(id) && p.runs[id].at(-1)[3] !== 'o') return id;
  return p.peers[0];
}
/** Periods in which the then newest version allowed a major: [[from, to, 'yes'|'open'], ...] */
export function periods(pkg, id, maj, today) {
  const cuts = [...new Set((pkg.runs[id] || []).map((r) => r[6]?.e?.[1] || r[1]))].sort(), out = [];
  cuts.forEach((d, i) => { const r = onDay(pkg, id, d), end = cuts[i + 1] || today; if (r?.[2] == null) return; const s = allows(r[2], maj).s; if (!ok(s)) return; const from = d < maj.day ? maj.day : d; if (from >= end && from !== today) return; const l = out.at(-1); if (l && l[1] === from && l[2] === s) l[1] = end; else out.push([from, end, s]); });
  return out;
}
/** Monthly share of packages whose newest version of that day allowed a major. */
export function history(list, id, maj, today) {
  const pts = []; let d = maj.day; for (let i = 0; i < 200 && d < today; i++) { pts.push(d); const x = new Date(`${maj.day}T00:00:00Z`); x.setUTCMonth(x.getUTCMonth() + i + 1); d = x.toISOString().slice(0, 10); } pts.push(today);
  const who = list.filter((p) => p.peers.includes(id)); return pts.map((day) => { let n = 0, y = 0, o = 0; for (const p of who) { const r = onDay(p, id, day); if (!r?.[2] || r[3] === 'd') continue; n++; const s = allows(r[2], maj).s; if (s === 'yes') y++; else if (s === 'open') o++; } return [day, n ? y / n * 100 : 0, n ? o / n * 100 : 0, n]; });
}
export { major, ok };
