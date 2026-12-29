import test from 'node:test';
import assert from 'node:assert/strict';
import { parse, cmp, affected, newest, lines, movingTags, majorOf } from '../lib/version.mjs';
import { useLine, usesIn, commentVersion } from '../lib/uses.mjs';
import { parseRefs } from '../lib/github.mjs';
import { distinct, popular, tally, near } from '../lib/sample.mjs';
const A = 'a'.repeat(40), B = 'b'.repeat(40), C = 'c'.repeat(40);

test('an annotated tag gives the commit, not the tag object', () => {
  const { tags, heads } = parseRefs(`${A}\trefs/tags/v1.0.0\n${B}\trefs/tags/v1.0.0^{}\n${C}\trefs/tags/v1\n${C}\trefs/heads/main\n`);
  assert.equal(tags.get('v1.0.0'), B); assert.equal(tags.get('v1'), C); assert.equal(heads.get('main'), C); assert.equal(tags.size, 2);
});
test('versions', () => {
  assert.deepEqual(parse('v4.2.1'), { n: [4, 2, 1], parts: 3, pre: false }); assert.equal(parse('v4.0.0-beta.1').pre, true); assert.equal(parse('v2-beta').pre, true); assert.equal(parse('stable'), null); assert.equal(parse('codeql-bundle-v2.20.1'), null);
  assert.equal(cmp('v10', 'v9.9.9'), 1); assert.equal(cmp('v4.0.0-rc.1', 'v4.0.0'), -1); assert.equal(cmp('1.2', 'v1.2'), 0); assert.equal(majorOf('v45.0.7'), 45);
  assert.deepEqual([...movingTags(['v4', 'v4.1', 'v4.1.0', 'v5', 'v3.0'])].sort(), ['v4', 'v4.1']);
});
test('the newest version', () => {
  const T = (...l) => l.map(([tag, rel = 0, day = '2026-01-01', sha = tag]) => ({ tag, rel, day, sha }));
  assert.equal(newest(T(['v4'], ['v4.2.1'], ['v5.0.0-beta'], ['v4.10.0'])), 'v4.10.0');
  assert.equal(newest(T(['v4.2.1', 1], ['v5.0.0', 2]), 'v4.2.1'), 'v4.2.1'); // marked as a trial by its makers
  assert.equal(newest(T(['v3.9.9', 1, '2026-05-01'], ['v4.0.0', 1, '2026-01-01']), 'v3.9.9'), 'v4.0.0'); // a late fix for an old line is not the newest
  assert.equal(newest(T(['v3', 1, '2026-03-20', A], ['v3.0.0', 0, '2026-03-20', A], ['v1.3.3', 1, '2024-01-31']), 'v3'), 'v3.0.0'); // microsoft/setup-msbuild: the release is called v3
  assert.equal(newest(T(['v1', 1, '2020-09-02'], ['v19.0.3', 0, '2026-12-18'], ['v19'])), 'v19.0.3'); // chromaui/action gave up release pages
  assert.equal(newest(T(['v20.0.0', 0, '2019-01-01'], ['v4.1.0', 1, '2026-01-01']), 'v4.1.0'), 'v4.1.0'); // a stray old tag with a high number
  assert.equal(newest(T(['20200101'], ['v1.2.0'])), 'v1.2.0'); assert.equal(newest(T(['2024.1.1', 1], ['2025.2.1', 1]), '2025.2.1'), '2025.2.1');
  assert.equal(newest(T(['v1', 1], ['v2', 1]), 'v2'), 'v2'); assert.equal(newest(T(['nightly'])), null); assert.equal(newest([]), null); assert.equal(newest(T(['v0.4.0', 2], ['v0.5.0', 2])), 'v0.5.0');
  assert.deepEqual(lines(['v4', 'v4.1.0', 'v4.2.0', 'v3.6.0', 'v5.0.0-rc1']), [{ major: 4, tag: 'v4.2.0' }, { major: 3, tag: 'v3.6.0' }]);
});
test('uses lines', () => {
  const u = useLine(`      - uses: "actions/checkout@${A}" # v4.2.1`); assert.equal(u.owner, 'actions'); assert.equal(u.sha, true); assert.equal(commentVersion(u.comment), 'v4.2.1'); assert.equal(u.quote, '"');
  assert.equal(useLine('  uses: github/codeql-action/upload-sarif@v3').path, 'upload-sarif'); assert.equal(useLine('uses: org/repo/.github/workflows/build.yml@main').path, '.github/workflows/build.yml');
  assert.equal(useLine('    uses: ./.github/actions/x').local, true); assert.equal(useLine('- uses: docker://alpine:3').docker, true); assert.equal(useLine('  # uses: actions/checkout@v4'), null); assert.equal(useLine('- uses: actions/checkout'), null);
  assert.equal(useLine("- uses: <script>alert(1)</script>@v1"), null); assert.equal(useLine('- uses: a/b@${{ matrix.v }}'), null);
  assert.equal(usesIn('jobs:\r\n  a:\r\n    steps:\r\n    - uses: a/b@v1\r\n').length, 1);
  assert.equal(commentVersion('tag=v4'), 'v4'); assert.equal(commentVersion('actions/checkout@v4.1'), 'v4.1'); assert.equal(commentVersion('keep in sync'), null); assert.equal(commentVersion('ratchet:actions/checkout@v3'), 'v3');
});
test('the sample counts repositories, not lines, and reads commits as versions', () => {
  const list = [distinct(['- uses: actions/checkout@v4\n- uses: Actions/checkout@v4', `- uses: a/b@${A} # v1.2.3`]), distinct(['- uses: actions/checkout@v5\n- uses: actions/checkout@v4']), distinct([`- uses: a/b/sub@${B} # v1.0.0`])];
  assert.equal(popular(list).get('actions/checkout'), 2);
  const t = tally({ day: '2026-12-29', repos: 9, list }, ['actions/checkout', 'a/b'], (k) => (k === 'a/b' ? new Map([['v1', A], ['v1.2.3', A], ['v1.1.0', B]]) : new Map()));
  assert.deepEqual(t.actions['actions/checkout'].majors, { v4: 2, v5: 1 }); assert.deepEqual(t.actions['a/b'].refs, { '=v1.1.0': 1, '=v1.2.3': 1 }); assert.deepEqual(t.comment, { right: 1, wrong: 1 }); assert.equal(t.someSha, 1); assert.equal(t.allSha, 1); assert.deepEqual(t.actions['a/b'].near, []); assert.deepEqual(near('a', { n: 4 }, { b: 4, c: 3, d: 1 }, { b: { n: 100 }, c: { n: 4 }, d: { n: 1 } }, 100), ['c', 'b']);
});
import { manifest, topKey } from '../lib/manifest.mjs';
test('action.yml', () => {
  const m = manifest(`name: 'It''s fine'\ndescription: >-\n  Sets up\n  things\ninputs:\n  x:\n    description: no\nruns:\n  using: "composite"\n  steps:\n    - uses: actions/cache@v4\n    - name: b\n      uses: a/b/c@${A} # v1\n    - run: echo\n`);
  assert.deepEqual(m, { using: 'composite', inner: ['actions/cache@v4', `a/b/c@${A}`], image: '', name: "It's fine", desc: 'Sets up things' });
  assert.equal(manifest('name: x\nruns:\n  using: node20\n  main: dist/index.js').using, 'node20'); assert.equal(manifest("runs:\n  using: 'docker'\n  image: 'docker://ghcr.io/a/b:v1'").image, 'docker://ghcr.io/a/b:v1');
  assert.equal(manifest('runs: { using: node24, main: a.js }').using, 'node24'); assert.equal(manifest('runs:\n  using: evil"><script>').using, ''); assert.equal(manifest('name: x').using, ''); assert.equal(topKey('description: "a \\"b\\" c" ', 'description'), 'a "b" c');
  assert.equal(manifest('runs:\n  using: composite\n  steps:\n  - uses: actions/setup-node@v4\nbranding:\n  icon: x').inner[0], 'actions/setup-node@v4');
});
import { check } from '../lib/check.mjs';
test('the checker', () => {
  const D = 'd'.repeat(40), E = 'e'.repeat(40), data = { day: '2026-12-29', alias: { 'old/name': 'a/b' }, a: { 'a/b': { n: 'a/b', l: 'v5.1.0', t: [['v5.2.0', E, '', 1], ['v5.1.0', A, ''], ['v5', A, ''], ['v4.2.0', B, 'node20'], ['v4', B, 'node20'], ['v4.1.0', C, 'node20']], b: { main: D }, w: [['< 4.2.0', 'CVE-2026-1', '4.2.0'], ['<= 4.2.0', 'CVE-2026-2', '5.0.0']] } } };
  const one = (s, m) => check(s, data, m).found[0];
  assert.equal(check('      - uses: a/b@v4\n', data).text, `      - uses: a/b@${B} # v4.2.0\n`); assert.equal(check('      - uses: "a/b/sub@v4" # keep\n', data, 'newest').text, `      - uses: "a/b/sub@${A}" # v5.1.0 keep\n`);
  const lie = one(`- uses: a/b@${C} # v4.2.0`); assert.equal(lie.level, 'bad'); assert.match(lie.notes.join(' '), /comment says v4.2.0, but this commit is v4.1.0/); assert.match(lie.now, new RegExp(`@${B} # v4.2.0$`));
  const good = one(`- uses: a/b@${A} # v5.1.0`); assert.equal(good.level, 'ok'); assert.equal(good.now, undefined);
  assert.equal(one('- uses: a/b@v5').to, 'v5.1.0'); // never to a version its makers marked as a trial
  assert.match(one('- uses: a/b@v4.1.0').notes.join(' '), /CVE-2026-1, fixed in 4.2.0.*CVE-2026-2, fixed in 5.0.0/); assert.match(one('- uses: a/b@v4').notes.join(' '), /No version of this line is free of it/); assert.equal(one(`- uses: a/b@${A} # v5.1.0`).notes.length, 1);
  const strange = one(`- uses: a/b@${D} # v5.1.0`, 'newest'); assert.equal(strange.level, 'unknown'); assert.equal(strange.now, undefined); // never replace silently what we do not know
  assert.match(one('- uses: a/b@main').notes[0], /is a branch/); assert.match(one('- uses: old/name@v5').notes.join(' '), /now called a\/b/); assert.equal(one('- uses: x/y@v1').level, 'unknown'); assert.equal(one('- uses: ./x').level, 'skip');
  assert.match(one('- uses: a/b@v3').notes.join(' '), /no tag called v3/); assert.equal(one('- uses: a/b@v3').now, undefined); assert.equal(one('- uses: a/b@v3', 'newest').to, 'v5.1.0');
  assert.equal(check('a: b\n# uses: a/b@v4\n', data).found.length, 0); assert.equal(one('- uses: a/__proto__@v1').level, 'unknown'); assert.equal(one('- uses: a/b@constructor').now, one('- uses: a/b@constructor').now);
});
test('ranges of known weaknesses', () => {
  assert.equal(affected('v45.0.7', '<= 45.0.7'), true); assert.equal(affected('v46.0.1', '<= 45.0.7'), false); assert.equal(affected('v2.1.0', '>= 2.0.0, < 2.3.1'), true); assert.equal(affected('v3.0.0', '>= 2.0.0, < 2.3.1'), false); assert.equal(affected('main', '< 2'), null); assert.equal(affected('v1', '= weird'), null);
});
import { derive, loose } from '../lib/record.mjs';
import { actionPage } from '../lib/action-page.mjs';
import { follow } from '../lib/actions.mjs';
import { software, images, remember, toolOf } from '../lib/images.mjs';
const evil = '"><img src=x onerror=alert(1)><script>alert(2)</script>';
const rec = { name: 'a/b', about: evil, archived: null, pushed: '2026-12-01', branch: 'main', latest: 'v5.1.0', path: '', day: '2026-12-29', heads: { main: C, [evil]: B }, releases: ['2026-12-01', '2026-11-01', '2025-01-01'], immutable: false,
  tags: [['v5.1.0', A, '2026-12-01', 'node24', 1], ['v5.0.0', C, '2026-11-01', 'node24', 1], ['v5', C, null, 'node24', 0], ['v4.2.0', B, '2025-01-01', 'node20', 1], ['v4', B, null, 'node20', 0]], detail: { sha: A, name: evil, desc: evil, using: 'composite', inner: ['actions/cache@v4', `x/y@${A}`], image: '', day: '2026-12-01' } };
const use = { n: 10, sha: 4, majors: { v5: 6, v4: 5, branch: 1 }, refs: { v5: 6 }, paths: { '': 10, [evil]: 2 }, near: [] };
test('what a page says follows from the record', () => {
  const r = derive('a/b', rec, use, [{ key: 'a/b', range: '< 5.0.0', fixed: '5.0.0', id: 'GHSA-x', cve: null, text: evil, day: '2026-01-01', severity: 'high' }], [{ day: '2026-12-20', tag: 'v5.0.0', old: A, now: C }, { day: '2026-12-20', tag: 'v5', old: A, now: C }], '2026-12-29');
  assert.equal(r.newest.sha, A); assert.deepEqual(r.majors.map((m) => [m.tag, m.n, m.weak]), [['v5.1.0', 6, 0], ['v4.2.0', 5, 1]]); assert.equal(r.first24.tag, 'v5.0.0'); assert.equal(r.year, 2); assert.deepEqual(r.majors[0].moving, { tag: 'v5', same: false, at: 'v5.0.0', sha: C });
  assert.deepEqual(loose(r).open, ['actions/cache@v4']);
  r.near = []; r.url = 'a/b/'; const p = actionPage(r, { total: 100, since: '2026-12-29', day: '2026-12-29', find: () => null, url: (x) => `/${x}` });
  assert.ok(p.body.includes(`uses: a/b@${A} # v5.1.0`)); assert.ok(!/<img|<script/.test(p.body)); assert.match(p.body, /it does not point to v5.1.0/); assert.match(p.body, /Until December 20, 2026 the tag <code>v5.0.0<\/code>/); assert.ok(!p.body.includes('the tag <code>v5</code> pointed')); // a short tag is meant to move
});
test('a tag we follow is not forgotten when newer ones push it out', () => {
  const t = new Map(Array.from({ length: 60 }, (_, i) => [`v1.${i}.0`, A])); const f = follow(t, [], []); assert.ok(!f.includes('v1.3.0')); assert.ok(follow(t, [], ['v1.3.0', 'v0.gone']).includes('v1.3.0')); assert.ok(!follow(t, [], ['v0.gone']).includes('v0.gone'));
});
test('runner lists', () => {
  const md = '# Ubuntu 26.04\n- OS Version: 26.04.1 LTS\n- Image Version: 20261214.36.1\n\n## Installed Software\n\n### Tools\n- Node.js 24.24.0\n- Clang: 20.1.8, 21.1.8\n- AzCopy 10.34.2 - available by `azcopy`\n- Vcpkg (build from commit 912a0edc0f)\n```\n- not a tool 1.2\n```\n#### Environment variables\n| Name | Value |\n| --- | --- |\n| X | 1.2 |\n\n### Java\n| Version | Environment Variable |\n| --- | --- |\n| 17.0.21+2 | A |\n| 21.0.13+2 (default) | B |\n\n### Cached Tools\n#### Go\n- 1.26.12\n- 1.27.5\n';
  const s = software(md); assert.equal(s.day, '2026-12-14'); assert.deepEqual(s.items, { 'Node.js': '24.24.0', Clang: '20.1.8, 21.1.8', AzCopy: '10.34.2', Java: '17.0.21, 21.0.13 (default)', 'Cached Go': '1.26.12, 1.27.5' }); assert.equal(toolOf('Cached Go'), 'cached-go');
  let h = remember(null, s); h = remember(h, { ...s, day: '2026-12-20', version: '20261220.1', items: { ...s.items, 'Node.js': '24.25.0' } }); assert.deepEqual(h.log.at(-1), ['Node.js', '24.25.0', '2026-12-20']); assert.equal(remember(h, { ...s, day: '2026-12-21', items: { a: '1' } }).last, '2026-12-20'); assert.equal(remember(h, s).last, '2026-12-20');
  assert.deepEqual(images('| Ubuntu 26.04<br>![x](y) | x64 | `ubuntu-latest` or `ubuntu-26.04` | [ubuntu-26.04] |\n[ubuntu-26.04]: https://github.com/actions/runner-images/blob/main/images/ubuntu/Ubuntu2604-Readme.md'), [{ name: 'Ubuntu 26.04', arch: 'x64', labels: ['ubuntu-latest', 'ubuntu-26.04'], file: 'images/ubuntu/Ubuntu2604-Readme.md' }]);
});
