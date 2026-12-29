import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { site, words, slugify, csv, h, implausible } from '../site.mjs';
const tmp = () => mkdtempSync(join(tmpdir(), 'site-')), cfg = { name: 'Demo', base: '/demo', origin: 'https://simonbot-dev.github.io' }, lorem = 'Every page has to say something of its own, otherwise it has no place on the web. ';
const layout = ({ body }) => `<body><main>${body}</main></body>`, long = (s) => Array.from({ length: 8 }, (_, i) => `<p>${s} fact ${String.fromCharCode(97 + i)} ${lorem}</p>`).join('');
const make = (add, c = {}) => { const out = join(tmp(), 'o'), s = site({ ...cfg, ...c }, { out, day: '2027-01-02', layout }); s.write('og.png', 'x'); s.page('', { title: 'Demo home', desc: 'A description that is long enough to be shown somewhere.', body: `<h1>Home</h1>${long('home')}<a href="${s.url('a/')}">a</a>` });
  s.page('a/', { title: 'Page about apples', desc: 'Another description that is long enough to be shown somewhere.', body: `<h1>Apples</h1>${long('orchard')}`, crumbs: [['Fruit', '']] }); add?.(s); return [out, s]; };
const fails = (add, re, c) => { const [out, s] = make(add, c), log = console.log, seen = []; console.log = (x) => seen.push(x); try { assert.throws(() => s.finish(), /nothing to publish/); } finally { console.log = log; } assert.match(seen.join('\n'), re); assert.equal(existsSync(out), false); };
const D = 'A third description that is certainly long enough to be shown.';
test('a good site passes and has its machine files', () => {
  const [out, s] = make((s) => s.page('thin/', { title: 'Thin', desc: D, index: false, body: '<h1>Thin</h1>' })); assert.equal(s.finish({ llms: '# Demo' }).indexable, 2);
  const f = (p) => readFileSync(join(out, p), 'utf8'); assert.match(f('a/index.html'), /<link rel="canonical" href="https:\/\/simonbot-dev.github.io\/demo\/a\/">/); assert.match(f('a/index.html'), /BreadcrumbList/); assert.match(f('thin/index.html'), /noindex/);
  assert.equal((f('sitemap.xml').match(/<loc>/g) || []).length, 2); assert.equal(f('day.txt'), '2027-01-02'); assert.deepEqual(Object.keys(JSON.parse(f('pages.json'))), ['', 'a/']);
});
test('the gate refuses what would embarrass us', () => {
  fails((s) => s.page('b/', { title: 'Page about apples', desc: D, body: `<h1>x</h1>${long('b')}` }), /same title/);
  fails((s) => s.page('b/', { title: 'B', desc: D, body: '<h1>x</h1>short' }), /characters of text/);
  fails((s) => s.page('b/', { title: 'B', desc: 'short', body: `<h1>x</h1><h1>y</h1>${long('b')}` }), /description missing[\s\S]*exactly one h1/);
  fails((s) => s.page('b/', { title: 'B', desc: D, body: `<h1>x</h1>${long('b')}<a href="/demo/nowhere/">n</a>` }), /broken link: \/demo\/nowhere/);
  fails((s) => s.page('b/', { title: 'B', desc: D, body: `<h1>x</h1>${long('b')}<img src="https://cdn.example/x.png" alt="">` }), /loads from elsewhere/);
  fails((s) => ['Berlin', 'Hamburg'].forEach((c, i) => s.page(`${c}/`, { title: `Snow in ${c}`, desc: `${D} ${c}`, body: `<h1>Snow in ${c}</h1>${long(`${c} ${i * 7}`)}` })), /2 pages differ only in name/);
  fails(null, /indexable pages, at most 1/, { limits: { pages: 1 } });
});
test('small helpers', () => {
  const w = words('de-DE'); assert.equal(w.nf(12345.5), '12.345,5'); assert.equal(w.date('2027-01-02'), '2. Januar 2027'); assert.equal(words().plural(2, 'page'), '2 pages');
  assert.equal(slugify('Łódź & Weißenfels'), 'lodz-and-weissenfels'); assert.equal(csv([['a,b', 'c"d']]), '"a,b","c""d"\n'); assert.equal(h('<a b="c">'), '&lt;a b=&quot;c&quot;&gt;');
  const m = join(tmp(), 'm.json'); assert.equal(implausible('2027-01-02', { x: 5 }, m), null); writeFileSync(m, JSON.stringify({ day: '2027-01-02', counts: { x: 100 } }));
  assert.match(implausible('2027-01-03', { x: 50 }, m), /fell from 100 to 50/); assert.match(implausible('2027-01-01', { x: 100 }, m), /older/); assert.equal(implausible('2027-01-03', { x: 0 }, m), 'empty data');
});
