// Once a week: which actions do the most-starred living public repositories use, and how do they pin them?
// Only sums are kept. No repository is named on the site.
import { gql, batch, str, usage } from './github.mjs';
import { usesIn, commentVersion } from './uses.mjs';
import { parse, cmp, majorOf } from './version.mjs';

/** The n most-starred public repositories that are not archived and had a push within a year. GitHub shows 1,000 per search, so the star count moves down. */
export async function topRepos(n, since) {
  const seen = new Map(); let max = null;
  while (seen.size < n) {
    let after = null, before = seen.size, low = null;
    for (let p = 0; p < 10 && seen.size < n; p++) {
      const d = await gql(`query($q:String!,$a:String){search(query:$q,type:REPOSITORY,first:100,after:$a){pageInfo{hasNextPage endCursor}nodes{...on Repository{nameWithOwner stargazerCount}}}}`, { q: `stars:${max ? `<=${max}` : '>=1000'} archived:false pushed:>${since} sort:stars-desc`, a: after });
      for (const r of d.search.nodes) if (r?.nameWithOwner) { seen.set(r.nameWithOwner, r.stargazerCount); low = r.stargazerCount; }
      if (!d.search.pageInfo.hasNextPage) break; after = d.search.pageInfo.endCursor;
    }
    if (seen.size === before || low === max) break; max = low;
  }
  return [...seen].slice(0, n).map(([name, stars]) => ({ name, stars }));
}
const question = (r) => { const [o, n] = r.name.split('/'); return `repository(owner:${str(o)},name:${str(n)}){object(expression:"HEAD:.github/workflows"){...on Tree{entries{name object{...on Blob{text}}}}}}`; };


/** Looks at all of them: {day, repos, stars, failed, withWorkflows, withLock, list: [[{name, path, ref, sha, says}]]}, one inner list per repository with uses. */
export async function sample(n, day) {
  const since = new Date(Date.parse(day) - 365 * 864e5).toISOString().slice(0, 10), repos = await topRepos(n, since), out = { day, repos: repos.length, stars: repos.at(-1)?.stars, failed: 0, withWorkflows: 0, withLock: 0, list: [] };
  console.log(`${repos.length} repositories, ${out.stars} stars and more, ${usage.queries} queries, ${Math.round(usage.seconds)} s, ${usage.left} points left`);
  await batch(repos, 20, question, (r, d) => {
    if (!d) { out.failed++; return; }
    const all = d.object?.entries || [], files = all.filter((e) => /\.ya?ml$/i.test(e.name) && e.object?.text);
    if (all.some((e) => e.name === 'actions.lock')) out.withLock++;
    if (files.length) { out.withWorkflows++; const l = distinct(files.map((f) => f.object.text)); if (l.length) out.list.push(l); }
  });
  if (out.failed > n * 0.1) throw new Error(`${out.failed} of ${n} repositories did not answer`);
  return out;
}
/** What one repository uses, each action and version once. Counting repositories, not lines, keeps one huge project from outweighing the rest. */
export function distinct(texts) {
  const seen = new Map();
  for (const t of texts) for (const u of usesIn(t)) if (u.owner) { const name = `${u.owner}/${u.repo}`, ref = u.sha ? u.ref.toLowerCase() : u.ref; seen.set(`${name}/${u.path}@${ref}`.toLowerCase(), { name, path: u.path, ref, sha: u.sha, says: u.sha ? commentVersion(u.comment) : null }); }
  return [...seen.values()];
}
const inc = (o, k, n = 1) => { o[k] = (o[k] || 0) + n; };
const topOf = (o, n) => Object.fromEntries(Object.entries(o).sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1)).slice(0, n));
/** How many repositories use each action (owner/name in lower case). */
export function popular(list) { const c = new Map(); for (const l of list) for (const k of new Set(l.map((u) => u.name.toLowerCase()))) c.set(k, (c.get(k) || 0) + 1); return c; }
/** Often in the same workflows: more often than their general use would suggest, not simply the most used ones. */
export const near = (k, a, pairs, all, total) => Object.entries(pairs).filter(([o, n]) => all[o] && n >= Math.min(3, a.n)).map(([o, n]) => [o, n / a.n / Math.sqrt(all[o].n / total)]).sort((x, y) => y[1] - x[1] || (x[0] < y[0] ? -1 : 1)).slice(0, 8).map(([o]) => o);
/** Sums per action. tagsOf(key) gives the Map tag => commit, so that a pinned commit can be read as the version it stands for. */
export function tally(s, keys, tagsOf, alias = (k) => k, runtimeOf = () => null) {
  const want = new Set(keys), out = { day: s.day, repos: s.repos, stars: s.stars, withWorkflows: s.withWorkflows, withLock: s.withLock, withUses: s.list.length, allSha: 0, someSha: 0, oldNode: 0, comment: { right: 0, wrong: 0 }, actions: {} }, bySha = new Map(), pairs = {};
  const rev = (k) => { if (!bySha.has(k)) { const m = new Map(); for (const [t, c] of [...(tagsOf(k) || [])].sort((a, b) => cmp(a[0], b[0]) || a[0].length - b[0].length)) if (parse(t)) m.set(c, t); bySha.set(k, m); } return bySha.get(k); };
  for (const l of s.list) {
    const sha = l.filter((u) => u.sha).length; if (sha === l.length) out.allSha++; else if (sha) out.someSha++;
    const mine = new Map(); let oldNode = false;
    for (const u of l) {
      const k = alias(u.name.toLowerCase()); if (!want.has(k)) continue;
      const m = mine.get(k) || mine.set(k, { majors: new Set(), refs: new Set(), paths: new Set(), sha: false, unknown: false, names: u.name }).get(k), v = u.sha ? rev(k).get(u.ref) : u.ref;
      m.paths.add(u.path); m.refs.add(u.sha ? (v ? `=${v}` : '=?') : u.ref); if (u.sha) m.sha = true;
      if (/^node(12|16|20)$/.test(v && runtimeOf(k, v))) oldNode = true;
      m.majors.add(v && parse(v) ? `v${majorOf(v)}` : u.sha ? '?' : 'branch');
      if (u.sha && u.says && v) { const a = parse(u.says).n, b = parse(v).n; if (a.every((x, i) => x === (b[i] ?? 0))) out.comment.right++; else out.comment.wrong++; }
    }
    if (oldNode) out.oldNode++;
    for (const [k, m] of mine) { const a = out.actions[k] ||= { n: 0, sha: 0, majors: {}, refs: {}, paths: {} }; a.n++; if (m.sha) a.sha++; for (const x of m.majors) inc(a.majors, x); for (const x of m.refs) inc(a.refs, x); for (const x of m.paths) inc(a.paths, x); for (const o of mine.keys()) if (o !== k) inc(pairs[k] ||= {}, o); }
  }
  for (const [k, a] of Object.entries(out.actions)) { a.refs = topOf(a.refs, 25); a.paths = topOf(a.paths, 12); a.near = near(k, a, pairs[k] || {}, out.actions, out.withUses); }
  return out;
}
