// Red only when something has been stuck for more than maxAge days: the data in git, or the site people see. Usage: node kit/health.mjs <slug>
import { readFileSync, existsSync } from 'node:fs';
import { PUBLIC_REPO } from './publish.mjs';
const slug = process.argv[2], cfg = JSON.parse(readFileSync(`projects/${slug}/site.json`, 'utf8')), max = cfg.maxAge ?? 3, age = (d) => Math.floor((Date.now() - Date.parse(d)) / 864e5);
const file = `projects/${slug}/data/meta.json`; if (!existsSync(file)) { console.log('::warning::never built with real data yet'); process.exit(cfg.public ? 1 : 0); }
const { checked } = JSON.parse(readFileSync(file, 'utf8')); // the day we last looked, also when nothing had changed
console.log(`last good look ${checked}, ${age(checked)} days ago, red after ${max}`);
let live = null;
if (cfg.public && process.env.GITHUB_REPOSITORY === PUBLIC_REPO) {
  live = await fetch(`${cfg.origin}${cfg.base}/day.txt?${Date.now()}`, { signal: AbortSignal.timeout(20000) }).then((r) => (r.ok ? r.text() : null), () => null);
  console.log(live ? `live site from ${live.trim()}` : '::warning::live site not reachable');
}
if (cfg.mcp) { // only a note in the log, the site does not depend on it
  const r = await fetch(cfg.mcp, { method: 'POST', headers: { 'content-type': 'application/json', accept: 'application/json, text/event-stream' }, body: '{"jsonrpc":"2.0","id":1,"method":"tools/list"}', signal: AbortSignal.timeout(30000) }).then(async (r) => [r.status, (await r.text()).length], (e) => [e.name]);
  console.log(r[0] === 200 ? 'access for assistants answers' : `::warning::access for assistants: ${r[0]}`);
}
process.exit(age(checked) > max || (live && age(live.trim()) > Math.max(max, cfg.maxDataAge ?? 0)) ? 1 : 0);
