// Questions to GitHub, only a few at a time: its limits count computing time, not only requests.
import { execFile } from 'node:child_process';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
export const usage = { queries: 0, points: 0, left: null, seconds: 0 };
/** One GraphQL query. Partial answers (a deleted repository among twenty) are fine; a refused query throws. */
export async function gql(query, variables = {}, tries = 4) {
  for (let i = 0; ; i++) {
    const t = Date.now();
    const r = await fetch('https://api.github.com/graphql', { method: 'POST', headers: { authorization: `Bearer ${process.env.GH_TOKEN}`, 'content-type': 'application/json', 'user-agent': 'action-pins' }, body: JSON.stringify({ query, variables }), signal: AbortSignal.timeout(60000) }).catch((e) => ({ status: e.name, headers: new Headers() }));
    const j = r.ok ? await r.json().catch(() => null) : null;
    usage.queries++; usage.seconds += (Date.now() - t) / 1000; usage.left = Number(r.headers.get('x-ratelimit-remaining') ?? usage.left);
    if (j?.data && !j.errors?.some((e) => e.type === 'RATE_LIMITED' || /timeout|something went wrong/i.test(e.message))) return j.data;
    const why = j?.errors?.[0]?.message || `HTTP ${r.status}`;
    if (i >= tries - 1) throw Object.assign(new Error(`GitHub: ${why.slice(0, 200)}`), { slow: /timeout|something went wrong|HTTP 50|TimeoutError/i.test(why) });
    const wait = Number(r.headers.get('retry-after')) || (r.headers.get('x-ratelimit-remaining') === '0' ? Math.max(5, Number(r.headers.get('x-ratelimit-reset')) - Date.now() / 1000 + 5) : r.status === 403 || r.status === 429 ? 60 : 3 * 3 ** i);
    if (wait > 1500) throw new Error(`GitHub: limit reached, ${Math.round(wait / 60)} minutes to go`);
    console.log(`waiting ${Math.round(wait)} s: ${why.slice(0, 120)}`); await sleep(wait * 1000);
  }
}
/** Asks about many things at once. A batch that is too heavy for GitHub is cut in half. */
export async function batch(items, size, one, onEach, workers = 3) {
  const queue = []; for (let i = 0; i < items.length; i += size) queue.push(items.slice(i, i + size));
  await Promise.all(Array.from({ length: workers }, async () => { while (queue.length) {
    const part = queue.shift(); let d;
    try { d = await gql(`{${part.map((x, i) => `r${i}:${one(x)}`).join('\n')}}`, {}, part.length > 1 ? 2 : 3); }
    catch (e) { if (!e.slow) throw e; if (part.length === 1) { onEach(part[0], undefined); continue; } const m = part.length >> 1; queue.unshift(part.slice(0, m), part.slice(m)); continue; }
    part.forEach((x, i) => onEach(x, d[`r${i}`]));
  } }));
}
export const str = (s) => JSON.stringify(String(s)); // a GraphQL string is written like a JSON string
/** Every tag and branch with the commit it points to, straight from git: {tags: Map, heads: Map}, null when the repository is gone. */
export const refs = (repo) => new Promise((ok, no) => {
  const auth = process.env.GH_TOKEN ? { GIT_CONFIG_COUNT: '1', GIT_CONFIG_KEY_0: 'http.https://github.com/.extraHeader', GIT_CONFIG_VALUE_0: `Authorization: Basic ${Buffer.from(`x-access-token:${process.env.GH_TOKEN}`).toString('base64')}` } : {};
  execFile('git', ['ls-remote', `https://github.com/${repo}`, 'refs/tags/*', 'refs/heads/*'], { maxBuffer: 1e8, timeout: 60000, env: { ...process.env, ...auth, GIT_TERMINAL_PROMPT: '0' } }, (e, out, err) => {
    if (e) return /not found|could not read Username|Authentication failed|has been disabled/i.test(err) ? ok(null) : no(new Error(`git: ${String(err).slice(0, 150)}`));
    ok(parseRefs(out));
  });
});
/** An annotated tag has two lines: the tag object, and with ^{} the commit it stands for. The commit is what a pin needs. */
export function parseRefs(out) {
  const tags = new Map(), heads = new Map();
  for (const l of out.split('\n')) {
    const m = l.match(/^([0-9a-f]{40})\trefs\/(tags|heads)\/(.+)$/); if (!m) continue;
    if (m[2] === 'heads') heads.set(m[3], m[1]);
    else if (m[3].endsWith('^{}')) tags.set(m[3].slice(0, -3), m[1]);
    else if (!tags.has(m[3])) tags.set(m[3], m[1]);
  }
  return { tags, heads };
}
/** Runs fn over items, a few at a time. */
export async function pool(items, n, fn) { const q = [...items.entries()]; await Promise.all(Array.from({ length: n }, async () => { while (q.length) { const [i, x] = q.shift(); await fn(x, i); } })); }
