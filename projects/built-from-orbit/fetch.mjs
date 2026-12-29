// Brings back the pictures that are already online (they live on the publishing branch, not in git history), then looks for new ones.
import { execFileSync } from 'node:child_process';
import { readFileSync, mkdirSync, cpSync, existsSync, rmSync } from 'node:fs';
import { PUBLIC_REPO } from '../../kit/publish.mjs';
const here = new URL('./', import.meta.url).pathname, cfg = JSON.parse(readFileSync(`${here}site.json`, 'utf8')), keep = `dist/${cfg.slug}/keep`, repo = process.env.GITHUB_REPOSITORY;
const run = (cmd, args, o = {}) => execFileSync(cmd, args, { stdio: ['ignore', 'inherit', 'inherit'], ...o });
mkdirSync(keep, { recursive: true });
if (repo && !existsSync(`${keep}/img`)) try {
  const tmp = `dist/${cfg.slug}/tmp`; rmSync(tmp, { recursive: true, force: true }); mkdirSync(tmp, { recursive: true }); const git = (...a) => run('git', a, { cwd: tmp });
  git('init', '-q', '.'); git('remote', 'add', 'origin', `https://x-access-token:${process.env.GH_TOKEN}@github.com/${repo}`); git('config', 'remote.origin.promisor', 'true'); git('config', 'remote.origin.partialclonefilter', 'blob:none'); git('sparse-checkout', 'set', '--no-cone', `/${cfg.slug}/img/`); // with this git asks for all pictures at once, otherwise one by one
  git('fetch', '-q', '--depth', '1', '--filter=blob:none', 'origin', cfg.public && repo === PUBLIC_REPO ? 'gh-pages' : 'preview'); git('checkout', '-q', 'FETCH_HEAD');
  cpSync(`${tmp}/${cfg.slug}/img`, `${keep}/img`, { recursive: true }); rmSync(tmp, { recursive: true, force: true });
} catch { console.log('no pictures online yet, all of them are cut again'); }
run('python3', ['-m', 'pip', 'install', '-q', '--disable-pip-version-check', 'rasterio>=1.4,<3', 'pillow>=11,<15', 'numpy>=2,<4']);
run('python3', [`${here}pictures.py`, keep]);
