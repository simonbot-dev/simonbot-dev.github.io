// Puts one site's folder on the shared branch without touching the others, then tells search engines what changed.
// The branch always has exactly one commit: no history, so the repository does not grow. Usage: node kit/publish.mjs <slug|hub> [folder]
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync, existsSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

export const PUBLIC_REPO = 'simonbot-dev/simonbot-dev.github.io';
/** Keeps yesterday's date for every page whose text did not change. Returns the paths that did. */
export function dates(dir, before) {
  const now = JSON.parse(readFileSync(join(dir, 'pages.json'), 'utf8')), changed = [];
  for (const [p, v] of Object.entries(now)) { const o = before?.[p]; if (o && o[0] === v[0]) v[1] = o[1]; else changed.push(p); }
  writeFileSync(join(dir, 'pages.json'), JSON.stringify(now));
  let i = 0; const d = Object.values(now).map((v) => v[1]);
  writeFileSync(join(dir, 'sitemap.xml'), readFileSync(join(dir, 'sitemap.xml'), 'utf8').replace(/<lastmod>[^<]*<\/lastmod>/g, () => `<lastmod>${d[i++]}</lastmod>`));
  return changed;
}
/** Replaces folder `slug` (or, for the hub, the files at the top) on `branch` of `remote` with the content of `dir`. Safe when others publish at the same moment. */
export function put({ remote, branch, slug, dir, message = `Site: ${slug}`, tries = 6 }) {
  const work = mkdtempSync(join(tmpdir(), 'pub-')), env = { ...process.env, GIT_INDEX_FILE: join(work, 'index'), GIT_AUTHOR_NAME: 'github-actions[bot]', GIT_COMMITTER_NAME: 'github-actions[bot]', GIT_AUTHOR_EMAIL: '41898282+github-actions[bot]@users.noreply.github.com', GIT_COMMITTER_EMAIL: '41898282+github-actions[bot]@users.noreply.github.com' };
  const git = (args, o = {}) => execFileSync('git', args, { cwd: work, env, maxBuffer: 1e9, stdio: ['pipe', 'pipe', 'pipe'], ...o }).toString();
  git(['init', '-q', '.']); git(['remote', 'add', 'origin', remote]);
  git(['config', 'remote.origin.promisor', 'true']); git(['config', 'remote.origin.partialclonefilter', 'blob:none']);
  let changed = [];
  for (let i = 1; ; i++) {
    let old = ''; try { git(['fetch', '-q', '--depth', '1', '--filter=blob:none', 'origin', branch]); old = git(['rev-parse', 'FETCH_HEAD']).trim(); } catch (e) { if (!/couldn't find remote ref/.test(String(e.stderr))) throw e; }
    if (existsSync(join(dir, 'pages.json'))) { let before = null; if (old) try { before = JSON.parse(git(['show', `${old}:${slug === 'hub' ? '' : `${slug}/`}pages.json`])); } catch (e) { if (!/does not exist|exists on disk/.test(String(e.stderr))) throw e; /* first time */ } changed = dates(dir, before); }
    git(['--work-tree', resolve(dir), 'add', '-A', '-f', '.']); const tree = git(['write-tree']).trim(); git(['read-tree', '--empty']);
    const have = old ? git(['ls-tree', '-z', old]).split('\0').filter(Boolean) : [], name = (l) => l.slice(l.indexOf('\t') + 1);
    const next = slug === 'hub'
      ? [...have.filter((l) => l.split(' ')[1] === 'tree'), ...git(['ls-tree', '-z', tree]).split('\0').filter(Boolean)] // the hub owns the files at the top, sites own the folders
      : [...have.filter((l) => name(l) !== slug), `040000 tree ${tree}\t${slug}`];
    const top = git(['mktree', '-z', '--missing'], { input: next.map((l) => `${l}\0`).join('') }).trim();
    if (old && git(['rev-parse', `${old}^{tree}`]).trim() === top) return { changed: [], same: true, sha: old };
    const sha = git(['commit-tree', top, '-m', message]).trim();
    try { git(['push', '-q', `--force-with-lease=refs/heads/${branch}:${old}`, 'origin', `${sha}:refs/heads/${branch}`]); return { changed, sha }; }
    catch (e) { if (i >= tries) throw new Error(`push: ${String(e.stderr).slice(-400)}`); execFileSync('sleep', [String(1 + Math.random() * 2 * i)]); } // somebody else was faster: take their state and try again
  }
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const [slug, dir = `dist/${slug}/_site`] = process.argv.slice(2), repo = process.env.GITHUB_REPOSITORY, token = process.env.GH_TOKEN;
  if (!existsSync(join(dir, 'index.html'))) { console.log('no new build, the site stays as it is'); process.exit(); }
  const cfg = JSON.parse(readFileSync(slug === 'hub' ? 'hub/site.json' : `projects/${slug}/site.json`, 'utf8')), live = cfg.public && repo === PUBLIC_REPO;
  const branch = live ? 'gh-pages' : 'preview'; // GitHub Pages serves gh-pages only
  const r = put({ remote: `https://x-access-token:${token}@github.com/${repo}`, branch, slug, dir });
  console.log(r.same ? 'nothing changed' : `on branch ${branch}, ${r.changed.length} pages with new text`);
  if (!live || r.same) process.exit();
  const api = (p, method = 'GET') => fetch(`https://api.github.com/repos/${repo}/pages${p && `/${p}`}`, { method, headers: { authorization: `Bearer ${token}`, accept: 'application/vnd.github+json' } });
  await new Promise((s) => setTimeout(s, 30000)); // a push by a workflow usually starts the Pages build, but GitHub does not promise it: ask if none came
  if ((await api('')).status === 404) { console.log('::warning::GitHub Pages is not switched on for this repository yet'); process.exit(); }
  const last = await api('builds/latest').then((x) => (x.ok ? x.json() : {}));
  if (last.commit !== r.sha) { const x = await api('builds', 'POST'); console.log(x.ok ? 'Pages build requested' : `::warning::Pages build not started: ${x.status}`); }
  const hub = JSON.parse(readFileSync('hub/site.json', 'utf8')), want = readFileSync(join(dir, 'day.txt'), 'utf8').trim(), root = cfg.origin + cfg.base;
  let ok = false; for (let i = 0; i < 20 && !ok; i++) { await new Promise((s) => setTimeout(s, 15000)); ok = await fetch(`${root}/day.txt?${Date.now()}`).then(async (x) => x.ok && (await x.text()).trim() === want, () => false); }
  if (!ok) { console.log('::warning::new version not visible yet, search engines are told next time'); process.exit(); }
  const urls = (process.env.ALL ? Object.keys(JSON.parse(readFileSync(join(dir, 'pages.json'), 'utf8'))) : r.changed).map((p) => `${root}/${p}`);
  for (let i = 0; i < urls.length; i += 5000) { // IndexNow: Bing, DuckDuckGo, Yandex, Seznam, Naver
    const x = await fetch('https://api.indexnow.org/indexnow', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ host: new URL(cfg.origin).host, key: hub.indexnow, keyLocation: `${cfg.origin}/${hub.indexnow}.txt`, urlList: urls.slice(i, i + 5000) }) }).catch((e) => ({ status: e.name }));
    console.log('IndexNow', x.status, urls.length);
  }
}
