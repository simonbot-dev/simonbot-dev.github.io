import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, mkdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { put } from '../publish.mjs';
process.env.GIT_ALLOW_PROTOCOL = 'file'; // only here: the tests publish into a folder
const g = (cwd, ...a) => execFileSync('git', a, { cwd, stdio: ['pipe', 'pipe', 'pipe'] }).toString();
const remote = mkdtempSync(join(tmpdir(), 'remote-')); g(remote, 'init', '-q', '--bare', '.'); g(remote, 'config', 'uploadpack.allowFilter', 'true');
const build = (day, pages) => { const d = mkdtempSync(join(tmpdir(), 'b-')); writeFileSync(join(d, 'day.txt'), day); mkdirSync(join(d, 'x'));  writeFileSync(join(d, 'x', 'index.html'), pages.x);
  writeFileSync(join(d, 'pages.json'), JSON.stringify(Object.fromEntries(Object.entries(pages).map(([k, v]) => [k, [v, day]])))); writeFileSync(join(d, 'sitemap.xml'), Object.keys(pages).map(() => `<lastmod>${day}</lastmod>`).join('')); return d; };
const show = (f) => g(remote, 'show', `b:${f}`), pub = (slug, dir) => put({ remote: `file://${remote}`, branch: 'b', slug, dir });
test('each site replaces only its own folder; dates stay true; one commit; nothing new means no push', () => {
  assert.deepEqual(pub('one', build('2027-01-01', { x: 'a', y: 'b' })).changed, ['x', 'y']);
  pub('two', build('2027-01-01', { x: 'zwei' }));
  const d = build('2027-01-02', { x: 'a', y: 'new' }); assert.deepEqual(pub('one', d).changed, ['y']);
  assert.equal(show('one/sitemap.xml'), '<lastmod>2027-01-01</lastmod><lastmod>2027-01-02</lastmod>'); assert.equal(show('two/x/index.html'), 'zwei'); assert.equal(g(remote, 'rev-list', '--count', 'b').trim(), '1');
  assert.equal(pub('one', d).same, true);
});
test('the hub owns the files at the top and leaves the folders alone', () => {
  const d = mkdtempSync(join(tmpdir(), 'h-')); writeFileSync(join(d, 'robots.txt'), 'v1'); writeFileSync(join(d, 'old.txt'), 'x'); pub('hub', d); assert.equal(show('robots.txt'), 'v1');
  const e = mkdtempSync(join(tmpdir(), 'h-')); writeFileSync(join(e, 'robots.txt'), 'v2'); pub('hub', e); assert.equal(show('robots.txt'), 'v2'); assert.throws(() => show('old.txt')); assert.equal(show('two/x/index.html'), 'zwei');
  pub('one', build('2027-01-03', { x: 'a', y: 'new' })); assert.equal(show('robots.txt'), 'v2');
});
test('somebody else publishing at the same moment is not overwritten', async () => {
  const run = (slug) => new Promise((ok, no) => { import('node:child_process').then(({ execFile }) => execFile(process.execPath, ['--input-type=module', '-e', `import {put} from ${JSON.stringify(new URL('../publish.mjs', import.meta.url).href)}; put({remote:'file://${remote}',branch:'b',slug:'${slug}',dir:'${build('2027-01-04', { x: slug })}'})`], (e, o, s) => (e ? no(new Error(s)) : ok()))); });
  await Promise.all(['p1', 'p2', 'p3', 'p4'].map(run)); for (const s of ['p1', 'p2', 'p3', 'p4', 'two']) assert.ok(show(`${s}/x/index.html`));
});
