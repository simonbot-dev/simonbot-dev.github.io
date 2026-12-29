// Third-party repositories: which Ubuntu and Debian releases does each one serve, and with what?
import { readFileSync } from 'node:fs';
import { cmp, stanzas, release, unpack } from './deb.mjs';
export const REPOS = JSON.parse(readFileSync(new URL('./repos.json', import.meta.url), 'utf8'))
  .map((r) => (r.ppa ? { ...r, id: `ppa-${r.ppa.replace(/[^a-z0-9]+/g, '-')}`, home: `https://launchpad.net/~${r.ppa.replace('/', '/+archive/ubuntu/')}`, ubuntu: `https://ppa.launchpadcontent.net/${r.ppa}/ubuntu|{r}|main` } : r));
const UA = { 'user-agent': 'Mozilla/5.0 (compatible; package-list-reader/1.0)' };
/** Bytes, or null when the server says that there is nothing (404, or 403 as storage buckets do). Anything else throws: not knowing is not "no". */
export async function bytes(url, { tries = 3, timeout = 60000 } = {}) {
  for (let i = 0; ; i++) {
    const r = await fetch(url, { headers: UA, signal: AbortSignal.timeout(timeout) }).then(async (r) => (r.ok ? { ok: Buffer.from(await r.arrayBuffer()) } : { status: r.status }), (e) => ({ status: e.cause?.code || e.name }));
    if (r.ok) return r.ok;
    if (r.status === 404 || r.status === 403 || r.status === 410) return null;
    if (i >= tries - 1) throw new Error(`${new URL(url).host}: ${r.status}`);
    await new Promise((s) => setTimeout(s, 1500 * 3 ** i));
  }
}
/** "clang-#" -> the three newest of clang-21, clang-22, ... ; plain names as they are */
export const pick = (newest, main) => main.flatMap((m) => {
  if (!m.includes('#')) return newest[m] ? [m] : [];
  const re = new RegExp(`^${m.replace(/[.+]/g, '\\$&').replace('#', '(\\d+(?:\\.\\d+)*)')}$`);
  return Object.keys(newest).map((n) => [n, n.match(re)?.[1]]).filter((x) => x[1]).sort((a, b) => cmp(b[1], a[1])).slice(0, 3).map((x) => x[0]);
});
/** One look. null = nothing there. Else {date, n, main: {package: version}, names: {package: version}}; n = 0 means that it answers with an empty list. */
export async function look(spec, main, get = bytes) {
  const [base, suite, comp] = spec.split('|'), root = suite ? `${base}/dists/${suite}` : base;
  let rf = null; for (let i = 0; i < 2 && !rf; i++) { if (i) await new Promise((s) => setTimeout(s, 3000)); rf = (await get(`${root}/InRelease`)) || (await get(`${root}/Release`)); } // ask twice before saying no
  if (!rf) return null; const text = rf.toString(); if (!/^(Origin|Suite|Codename|Date|SHA256|MD5Sum|Label|Archive|Architectures|SHA1):/m.test(text)) return null; // a friendly error page with status 200
  const { head, files } = release(text), dir = suite ? `${comp}/binary-amd64/` : ''; let list = null;
  for (const x of ['.xz', '.gz', '.bz2', '']) { const b = await get(`${root}/${dir}Packages${x}`, { timeout: 180000 }); if (b?.length) { list = unpack(b, `Packages${x}`); break; } }
  if (list === null) { const f = files[`${dir}Packages`]; if ((f?.SHA256 || f?.SHA512)?.[1] !== 0) throw new Error(`${new URL(base).host}: release file without a package list`); list = ''; }
  const newest = {}, about = {}; stanzas(list, (p) => { if (!/^[a-z0-9][a-z0-9+.-]+$/i.test(p.Package || '') || !p.Version) return; if (!newest[p.Package] || cmp(p.Version, newest[p.Package]) > 0) { newest[p.Package] = p.Version; about[p.Package] = p.Description; } });
  return { date: Date.parse(head.Date) ? new Date(head.Date).toISOString().slice(0, 10) : null, n: Object.keys(newest).length, main: Object.fromEntries(pick(newest, main).map((k) => [k, newest[k]])), names: newest, about, label: /instead|moved|deprecated|obsolete/i.test(head.Label || '') ? head.Label.slice(0, 120) : undefined };
}
export const fill = (spec, { code, version }) => spec.replaceAll('{r}', code).replaceAll('{vv}', version.replace('.', '')).replaceAll('{v}', version);
/** Looks at everything: [{id, at: {release or 'any': null | {...} | {error}}}] */
export async function lookAll(rels, get = bytes) {
  const jobs = [], out = new Map(REPOS.map((r) => [r.id, { id: r.id, at: {} }]));
  for (const r of REPOS) { for (const x of rels) if (r[x.os]) jobs.push([r, x.code, fill(r[x.os], x)]); if (r.any) jobs.push([r, 'any', r.any]); }
  await Promise.all(Array.from({ length: 24 }, async () => { for (let j; (j = jobs.shift());) { const [r, k, spec] = j; out.get(r.id).at[k] = await look(spec, r.main, get).catch((e) => ({ error: String(e.message).slice(0, 120) })); } }));
  return [...out.values()];
}
