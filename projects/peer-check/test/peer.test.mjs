import test from 'node:test';
import assert from 'node:assert/strict';
import { extract, lineage, allows, verdict, onDay, pick } from '../lib/model.mjs';
import { read, judge, explain, present } from '../lib/checker.mjs';

const react = lineage({ 'dist-tags': { latest: '19.2.0' }, versions: Object.fromEntries(['17.0.2', '18.0.0', '18.3.1', '19.0.0-rc.1', '19.0.0', '19.1.0', '19.2.0', '20.0.0'].map((v) => [v, {}])), time: Object.fromEntries([['17.0.2', '2021-03-22'], ['18.0.0', '2022-03-29'], ['18.3.1', '2024-04-26'], ['19.0.0-rc.1', '2024-11-14'], ['19.0.0', '2024-12-05'], ['19.1.0', '2025-03-28'], ['19.2.0', '2025-10-01'], ['20.0.0', '2026-01-01']].map(([v, d]) => [v, `${d}T10:00:00Z`])) }, 17);
const R = (m) => react.find((x) => x.m === m);
const doc = (name, list, latest = list.at(-1)[0], more = {}) => ({ name, 'dist-tags': { latest }, time: Object.fromEntries(list.map(([v, d]) => [v, `${d}T00:00:00Z`])), versions: Object.fromEntries(list.map(([v, , peer, x = {}]) => [v, { version: v, ...(peer ? { peerDependencies: { react: peer } } : {}), ...x }])), ...more });

test('majors of a partner: no pre-releases, nothing above the official newest', () => { assert.deepEqual(react.map((x) => [x.m, x.first, x.day, x.last]), [[17, '17.0.2', '2021-03-22', '17.0.2'], [18, '18.0.0', '2022-03-29', '18.3.1'], [19, '19.0.0', '2024-12-05', '19.2.0']]); });
test('a range that names a major is told apart from one with no upper end', () => {
  for (const [r, s] of [['^18 || ^19', 'yes'], ['>=16 <20', 'yes'], ['>=19', 'yes'], ['16 - 19', 'yes'], ['19', 'yes'], ['>=16 || ^19.0.0-rc', 'yes'], ['>=16', 'open'], ['*', 'open'], ['', 'open'], ['>16.8.0', 'open'], ['^18', 'no'], ['19.0.0-rc-66855b96-20241106', 'no'], ['19.0.0 - 19.1', 'part'], ['workspace:*', 'odd'], ['latest', 'odd']]) assert.equal(allows(r, R(19)).s, s, r);
  assert.equal(allows('^19.1.0', R(19)).from, '19.1.0'); assert.equal(allows('~19.0.0', R(19)).to, '19.0.0');
});
test('since which version, when it was named, and older lines that got it too', () => {
  const p = extract(doc('x', [['1.0.0', '2020-01-01', '>=16'], ['2.0.0', '2022-05-01', '^17 || ^18'], ['2.4.0', '2025-02-01', '^17 || ^18 || ^19'], ['3.0.0', '2024-06-01', '^18'], ['3.1.0', '2024-12-13', '^18 || ^19'], ['3.2.0', '2025-05-05', '^18 || ^19']]));
  const v = verdict(p, 'react', R(19)); assert.equal(v.state, 'yes'); assert.deepEqual(v.since, ['3.1.0', '2024-12-13']); assert.deepEqual(v.older, [['2.4.0', '2025-02-01']]);
  const old = verdict(p, 'react', R(17)); assert.equal(old.state, 'no'); assert.deepEqual(old.last, ['2.4.0', '2025-02-01']); assert.equal(old.lost[0], '3.0.0');
  assert.equal(onDay(p, 'react', '2024-12-01')[0], '3.0.0');
  assert.equal(pick(p, '^2.0.0'), '2.4.0'); assert.equal(pick(p, '~3.1.0'), null); assert.equal(pick(p, '3.1.0'), '3.1.0');
});
test('open first, named later', () => { const p = extract(doc('x', [['1.0.0', '2020-01-01', '>=16'], ['1.5.0', '2025-01-02', '>=16 <20']])), v = verdict(p, 'react', R(19)); assert.equal(v.always, true); assert.deepEqual(v.named, ['1.5.0', '2025-01-02']); });
test('silence is not a yes, a withdrawn version is named with its replacement, pre-releases do not count', () => {
  const p = extract(doc('x', [['1.0.0', '2020-01-01'], ['1.1.0', '2025-01-01', '^19', { deprecated: 'broken' }], ['1.2.0', '2025-01-02', '^19'], ['2.0.0-beta.1', '2025-02-02', '^18']], '1.2.0'));
  assert.equal(p.count, 3); assert.deepEqual(verdict(p, 'react', R(19)).since, ['1.1.0', '2025-01-01']); assert.equal(verdict(p, 'react', R(19)).instead, '1.2.0'); assert.equal(verdict(p, 'react', R(19)).always, false); assert.equal(verdict(p, 'vue', R(19)), null);
});
test('a pre-release that would help is mentioned, a deprecated package keeps its message', () => {
  const d = doc('x', [['1.0.0', '2022-01-01', '^18', { deprecated: 'use\u202e y\n<b>now</b>' }], ['2.0.0-beta.1', '2025-02-02', '^19']], '1.0.0'); d['dist-tags'].beta = '2.0.0-beta.1';
  const p = extract(d); assert.equal(p.gone, 'use y <b>now</b>'); assert.deepEqual(verdict(p, 'react', R(19)).ahead, ['beta', '2.0.0-beta.1', '2025-02-02']);
});
test('strange metadata does not break anything', () => { const d = doc('x', [['1.0.0', '2022-01-01', '^18']]); d.versions['1.0.0'].peerDependencies = { react: { evil: 1 }, vue: '^3' }; d.versions['1.0.0'].engines = ['node']; d.keywords = 'react'; const p = extract(d); assert.deepEqual(Object.keys(p.runs), ['vue']); assert.deepEqual(p.kw, []); });

const data = { day: '2026-01-01', partners: { react: { label: 'React', names: ['react', 'react-dom'], majors: react }, node: { label: 'Node.js', names: ['node'], majors: [{ m: 20, day: '2023-04-18', first: '20.0.0', last: '20.1.0', all: ['20.0.0', '20.1.0'] }] } }, p: Object.fromEntries([doc('stops', [['1.0.0', '2022-01-01', '^18']]), doc('moved', [['1.0.0', '2022-01-01', '^18'], ['2.0.0', '2025-01-01', '^19']]), doc('fine', [['1.0.0', '2022-01-01', '^18 || ^19']]), doc('loose', [['1.0.0', '2022-01-01', '>=16']])].map((d) => [d.name, extract(d)])) };
test('checker: what stops, what needs a newer version, what we do not know', () => {
  const i = read(JSON.stringify({ dependencies: { react: '^18.3.1', stops: '^1.0.0', moved: '^1.0.0', fine: '^1.0.0', loose: '^1.0.0', left: '^9', constructor: '1', linked: 'file:../x' } })); assert.deepEqual(present(i, data), { react: 18 });
  const { results, unknown } = judge(i, { react: 19 }, data); assert.deepEqual(results.map((r) => [r.package, r.level]), [['stops', 'stop'], ['moved', 'raise'], ['loose', 'open'], ['fine', 'fine']]); assert.equal(results[1].to, '2.0.0'); assert.deepEqual(unknown, ['left', 'constructor', 'linked']);
});
test('checker reads real npm messages and refuses nonsense', () => {
  const e = read('npm error Found: react@19.2.0\nnpm error Could not resolve dependency:\nnpm error peer react@"^18" from moved@1.0.0\nnpm error node_modules/moved'); assert.deepEqual(e.asks, [['moved', '1.0.0', 'react', '^18']]);
  const [x] = explain(e, data); assert.equal(x.now.since[0], '2.0.0'); assert.equal(x.found, '19.2.0');
  const n = read("npm warn EBADENGINE Unsupported engine {\nnpm warn EBADENGINE   package: '@a/b@3.0.0',\nnpm warn EBADENGINE   required: { node: '>=22' },\nnpm warn EBADENGINE   current: { node: 'v20.1.0', npm: '10' }\nnpm warn EBADENGINE }"); assert.deepEqual(n.asks, [['@a/b', '3.0.0', 'node', '>=22']]); assert.equal(explain(n, data)[0].followed, false);
  for (const s of ['', 'hello', '[]', '{}', 'null', 'npm error ERESOLVE']) assert.equal(read(s).kind, 'bad', s);
});
test('an old range without an end is no advice for a major it could not know', () => {
  const p = extract(doc('x', [['1.0.0', '2015-01-01', '>=0.13'], ['2.0.0', '2020-01-01', '^16 || ^17'], ['2.9.0', '2021-06-01', '^16 || ^17'], ['3.0.0', '2022-06-01', '^18']]));
  const v = verdict(p, 'react', R(19)); assert.equal(v.state, 'no'); assert.equal(v.last, undefined);
  const o = verdict(p, 'react', R(17)); assert.deepEqual(o.last, ['2.9.0', '2021-06-01']); assert.deepEqual(o.lost, ['3.0.0', '2022-06-01']);
});
test('parts released in lockstep with the partner are not judged against it', () => { const p = extract(doc('x', [['19.0.0', '2024-12-05', '19.0.0'], ['19.1.0', '2025-03-28', '19.1.0']])); assert.deepEqual(p.runs, {}); });
test('a fix to an older line does not move the day (the case of next 15.0.7 and 15.1.0)', () => {
  const p = extract(doc('x', [['15.0.0', '2024-10-21', '^18'], ['15.1.0', '2024-12-10', '^18 || ^19'], ['15.0.7', '2025-12-11', '^18 || ^19'], ['16.0.0', '2025-10-22', '^18 || ^19']], '16.0.0'));
  const v = verdict(p, 'react', R(19)); assert.deepEqual(v.since, ['15.1.0', '2024-12-10']); assert.deepEqual(v.low, ['15.0.7', '2025-12-11']); assert.equal(onDay(p, 'react', '2024-12-20')[2], '^18 || ^19');
});
test('silence in between is said, and does not count as a new arrival', () => {
  const p = extract(doc('x', [['1.0.0', '2024-12-10', '^19'], ['1.1.0', '2025-01-10'], ['1.2.0', '2025-02-10', '^19']])), v = verdict(p, 'react', R(19)); assert.equal(v.mute, true); assert.equal(v.fresh, undefined); assert.deepEqual(v.since, ['1.2.0', '2025-02-10']);
  assert.equal(verdict(extract(doc('y', [['1.0.0', '2022-12-10', '^18'], ['1.1.0', '2025-01-10', '^19']])), 'react', R(19)).fresh, true);
});
test('a pinned partner: since the major, and since its newest release', () => {
  const R19 = { m: 19, last: '19.3.1', day: '2024-12-05', all: ['19.0.0', '19.2.0', '19.3.0', '19.3.1'] }, v = verdict(extract(doc('x', [['8.0.0', '2024-01-10', '^18'], ['9.0.0', '2025-02-19', '>=19 <19.3'], ['9.8.0', '2026-12-10', '^19']])), 'react', R19);
  assert.deepEqual(v.since, ['9.0.0', '2025-02-19']); assert.deepEqual(v.full, ['9.8.0', '2026-12-10']); assert.equal(v.fresh, undefined); assert.equal(v.older, undefined);
});
