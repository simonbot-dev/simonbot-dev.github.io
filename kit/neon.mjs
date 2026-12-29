// Talks to a site's private Neon function from GitHub Actions. Usage: node kit/neon.mjs <slug> ship | export | call <path> [file]
// In fetch.mjs: const call = await neon('my-slug'); await call('/looks', { method: 'POST', body: JSON.stringify({...}) })
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
export async function neon(slug, base = JSON.parse(readFileSync(`projects/${slug}/site.json`, 'utf8')).neon) {
  const { ACTIONS_ID_TOKEN_REQUEST_URL: u, ACTIONS_ID_TOKEN_REQUEST_TOKEN: t } = process.env; if (!u) throw new Error('works only inside GitHub Actions');
  let value, at = 0;
  return async (path, init = {}) => {
    for (let i = 0; ; i++) {
      if (Date.now() - at > 240e3) { value = (await (await fetch(`${u}&audience=site:${slug}`, { headers: { authorization: `Bearer ${t}` } })).json()).value; at = Date.now(); } // the proof is valid for about five minutes
      const r = await fetch(base.replace(/\/$/, '') + path, { ...init, headers: { authorization: `Bearer ${value}` }, signal: AbortSignal.timeout(890000) }).catch((e) => ({ status: e.name, text: async () => String(e) }));
      if (r.ok) return r;
      if (i >= 3) throw new Error(`${path}: ${r.status} ${(await r.text()).slice(0, 300)}`);
      await new Promise((s) => setTimeout(s, 10000 * 2 ** i));
    }
  };
}
if (import.meta.url === `file://${process.argv[1]}`) {
  const [slug, what, path, file] = process.argv.slice(2), cfg = JSON.parse(readFileSync(`projects/${slug}/site.json`, 'utf8'));
  if (!cfg.neon) { console.log('this site has no Neon function'); process.exit(); }
  const call = await neon(slug);
  if (what === 'ship') console.log(await (await call('/', { method: 'PUT', body: readFileSync(`dist/${slug}/app.mjs`) })).text());
  else if (what === 'call') console.log((await (await call(path, { method: 'POST', body: file ? readFileSync(file) : undefined })).text()).slice(0, 2000));
  else try { const s = await (await call('/export')).text(); JSON.parse(s); mkdirSync(`dist/${slug}`, { recursive: true }); writeFileSync(`dist/${slug}/export.json`, s); console.log(`${s.length} bytes`); }
  catch (e) { console.log(`::warning::No data today, the site stays as it is. ${e.message}`); } // the health step turns red if this lasts
}
