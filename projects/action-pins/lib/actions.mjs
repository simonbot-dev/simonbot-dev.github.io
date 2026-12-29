// The daily look at every action: which commit does each version tag point to, when was it released, which Node version does it ask for?
import { batch, str, refs, pool } from './github.mjs';
import { parse, cmp, lines, newest, movingTags } from './version.mjs';
import { manifest } from './manifest.mjs';
const RECENT = 24;
const info = (key) => { const [o, n] = key.split('/'); return `repository(owner:${str(o)},name:${str(n)}){nameWithOwner description isArchived archivedAt pushedAt licenseInfo{spdxId} defaultBranchRef{name} latestRelease{tagName} releases(first:60,orderBy:{field:CREATED_AT,direction:DESC}){nodes{tagName publishedAt isPrerelease isDraft immutable}}}`; };
/** Which tags we follow: the newest versions, the newest of every major line, the moving tags, whatever people use, and everything we followed yesterday. */
export function follow(tags, used = [], before = []) {
  const v = [...tags.keys()].filter((t) => parse(t)), moving = movingTags(v), stable = v.filter((t) => !parse(t).pre && !moving.has(t)).sort(cmp).reverse();
  return [...new Set([...stable.slice(0, RECENT), ...lines(v).map((l) => l.tag), ...[...moving].filter((t) => parse(t).parts === 1), ...used, ...before])].filter((t) => tags.has(t)).sort((a, b) => cmp(b, a) || (a < b ? -1 : 1));
}
/** old: yesterday's record or undefined. usage: {paths: {path: n}, refs: [ref names seen in the sample]}. Returns the new records; one that could not be read keeps yesterday's. */
export async function look(keys, usage, old, day) {
  const git = new Map(), tagsOf = new Map(), api = new Map(), out = {}, stats = { asked: keys.length, gone: 0, failed: 0, tagsLookedUp: 0 };
  await pool(keys, 12, async (k) => { for (let i = 0; i < 3; i++) try { const g = await refs(k); git.set(k, g); if (g) tagsOf.set(k, g.tags); return; } catch (e) { if (i === 2) console.log(k, e.message); } });
  await batch(keys.filter((k) => git.get(k)), 20, info, (k, d) => { if (d) api.set(k, d); });
  const need = [], more = new Map();
  for (const k of keys) {
    const g = git.get(k), a = api.get(k), was = old[k], u = usage[k] || { paths: {}, refs: [] };
    if (g === null || (g && a === undefined)) { if (g === null) { stats.gone++; out[k] = { ...(was || { name: k, about: '', archived: null, branch: null, latest: null, path: '', heads: {}, releases: [], immutable: null, tags: [] }), gone: was?.gone || day, day }; } else { stats.failed++; if (was) out[k] = was; } continue; }
    if (!g) { stats.failed++; if (was) out[k] = was; continue; }
    const releases = a.releases.nodes.filter((r) => !r.isDraft && r.publishedAt).map((r) => ({ tag: r.tagName, day: r.publishedAt.slice(0, 10), pre: r.isPrerelease, immutable: r.immutable })), byTag = new Map(releases.map((r) => [r.tag, r]));
    const followed = follow(g.tags, u.refs, (was?.tags || []).map((t) => t[0])), known = new Map((was?.tags || []).map((t) => [`${t[0]} ${t[1]}`, t])), runtime = new Map((was?.tags || []).map((t) => [t[1], t[3]]));
    const main = Object.keys(u.paths).includes('') || !Object.keys(u.paths).length ? '' : Object.entries(u.paths).sort((x, y) => y[1] - x[1])[0][0], moving = movingTags(followed), same = !was || was.path === main;
    out[k] = { name: a.nameWithOwner, about: a.description || '', archived: a.isArchived ? (a.archivedAt || day).slice(0, 10) : null, pushed: a.pushedAt?.slice(0, 10), branch: a.defaultBranchRef?.name || null, latest: null, path: main, day,
      heads: Object.fromEntries(u.refs.filter((r) => g.heads.has(r) && !g.tags.has(r)).concat(a.defaultBranchRef ? [a.defaultBranchRef.name] : []).slice(0, 12).map((h) => [h, g.heads.get(h)])),
      releases: [...new Set(releases.filter((r) => !r.pre && parse(r.tag)).map((r) => r.day))].slice(0, 60), immutable: null,
      // [tag, commit, day, runtime, release page: 0 none, 1 yes, 2 marked as a trial]. A tag that moves (v4) has no release day of its own: there the day of its commit counts.
      tags: followed.map((t) => { const sha = g.tags.get(t), r = byTag.get(t), day1 = r && !moving.has(t) && parse(t)?.parts !== 1 ? r.day : null; return [t, sha, day1 || known.get(`${t} ${sha}`)?.[2] || null, (same && runtime.get(sha)) || null, r ? (r.pre ? 2 : 1) : 0]; }) };
    if (!main.startsWith('.github/workflows/')) { const seen = new Set(); for (const t of out[k].tags) if (!seen.has(t[1]) && (t[3] === null || t[2] === null)) { seen.add(t[1]); need.push([k, main, t[1]]); } }
    else for (const t of out[k].tags) if (t[2] === null) need.push([k, main, t[1]]);
    more.set(k, { byTag, latest: a.latestRelease?.tagName || null, was, main });
  }
  stats.tagsLookedUp = need.length;
  await lookUp(need, (k, sha, m, when) => { for (const t of out[k].tags) if (t[1] === sha) { t[2] ??= when; t[3] ??= m ? m.using : '-'; } }); // '-' = no action.yml there
  const details = []; // now that all days are known: which version is the newest, and what does its action.yml say?
  for (const [k, { byTag, latest, was, main }] of more) {
    const rec = out[k]; rec.latest = newest(rec.tags.map(([tag, sha, d, , rel]) => ({ tag, sha, day: d, rel })), latest); const r = byTag.get(rec.latest), sha = rec.latest ? rec.tags.find((t) => t[0] === rec.latest)[1] : rec.heads[rec.branch];
    rec.immutable = r?.immutable ?? null; if (was?.detail?.sha === sha && was.path === main) rec.detail = was.detail; else if (sha) details.push([k, main, sha]);
  }
  await lookUp(details, (k, sha, m, when) => { out[k].detail = { sha, name: m?.name || '', desc: m?.desc || '', using: m?.using || '', inner: (m?.inner || []).slice(0, 25), image: m?.image || '', day: when }; });
  return { out, stats, tagsOf };
}
/** Day and action.yml of many commits: wanted = [[key, path, commit]]. found(key, commit, manifest or null, day). */
async function lookUp(wanted, found) {
  const byRepo = new Map(); for (const n of wanted) if (n[2]) byRepo.set(n[0], [...(byRepo.get(n[0]) || []), n]);
  const parts = [...byRepo].flatMap(([k, l]) => Array.from({ length: Math.ceil(l.length / 25) }, (_, i) => [k, l.slice(i * 25, i * 25 + 25)]));
  await batch(parts, 4, ([k, l]) => { const [o, n] = k.split('/'); return `repository(owner:${str(o)},name:${str(n)}){${l.map(([, path, sha], i) => { const p = path ? `${path}/` : ''; return `c${i}:object(oid:"${sha}"){...on Commit{committedDate}} a${i}:object(expression:${str(`${sha}:${p}action.yml`)}){...on Blob{text}} b${i}:object(expression:${str(`${sha}:${p}action.yaml`)}){...on Blob{text}}`; }).join(' ')}}`; },
    ([k, l], d) => { if (d) l.forEach(([, , sha], i) => found(k, sha, manifest(d[`a${i}`]?.text || d[`b${i}`]?.text), d[`c${i}`]?.committedDate?.slice(0, 10) || null)); });
}
