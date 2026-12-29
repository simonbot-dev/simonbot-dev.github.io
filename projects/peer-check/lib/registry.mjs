// Polite access to the public npm registry: at most five questions at a time, no website crawling, retries with pauses.
const ROOT = 'https://registry.npmjs.org', H = { 'user-agent': 'peer-check (open data, reads public package metadata, 5 at a time)' };
const pause = (ms) => new Promise((r) => setTimeout(r, ms));
let asked = 0; export const requests = () => asked;
export const address = (name) => name.replace('/', '%2f');
/** JSON, or null when the package does not exist (any more). Throws when the registry does not answer after four tries. */
export async function get(path, headers = {}) {
  for (let i = 0; ; i++) {
    let why;
    try {
      asked++;
      const r = await fetch(`${ROOT}/${path}`, { headers: { ...H, ...headers }, signal: AbortSignal.timeout(90000) });
      if (r.ok) return await r.json();
      if ([404, 405, 410, 451].includes(r.status)) { await r.arrayBuffer(); return null; }
      why = `answered ${r.status}`; if (r.status === 429) { await r.arrayBuffer(); await pause(Math.min(60, Math.max(3 * (i + 1), Number(r.headers.get('retry-after')) || 0)) * 1000 + Math.random() * 2000); if (i < 7) continue; }
    } catch (e) { why = e.name; }
    if (i >= 3) throw new Error(`registry: ${path.slice(0, 80)} ${why}`);
    await pause(1500 * 3 ** i);
  }
}
/** The short document that npm itself reads when it installs something. It comes from the registry's cache and is not rationed, unlike the small addresses for single versions. */
export const short = (name) => get(address(name), { accept: 'application/vnd.npm.install-v1+json' });
/** Runs f over a list, n at a time. */
export async function each(list, f, n = 5) { let i = 0; await Promise.all(Array.from({ length: n }, async () => { while (i < list.length) { const k = i++; await f(list[k], k); } })); }
/** Weekly downloads of names without a scope, a hundred at once, from npm's own counting service. Map of name -> number; what did not answer is missing. */
export async function downloads(list) {
  const out = new Map(); for (let i = 0; i < list.length; i += 100) for (let k = 0; k < 3; k++) {
    const names = list.slice(i, i + 100); try {
      const r = await fetch(`https://api.npmjs.org/downloads/point/last-week/${names.join(',')}`, { headers: H, signal: AbortSignal.timeout(20000) }); if (r.status === 429) { await pause(Math.min(30, Number(r.headers.get('retry-after')) || 8) * 1000); continue; } if (!r.ok) break;
      const j = await r.json(); for (const n of names) { const d = names.length === 1 ? j : j[n]; if (typeof d?.downloads === 'number') out.set(n, d.downloads); } break;
    } catch { if (!out.size) return out; }
  } return out;
}
/** The same for whole scopes, from the search: "@scope/" returns most of a family in one or two answers. */
export async function family(scope) {
  const out = new Map(); for (const from of [0, 250]) { const j = await get(`-/v1/search?text=${encodeURIComponent(`${scope}/`)}&size=250&from=${from}`).catch(() => null), l = j?.objects || []; let mine = 0; for (const o of l) if (o.package?.name?.startsWith(`${scope}/`)) { mine++; if (typeof o.downloads?.weekly === 'number') out.set(o.package.name, o.downloads.weekly); } if (mine < 100) break; } return out;
}
