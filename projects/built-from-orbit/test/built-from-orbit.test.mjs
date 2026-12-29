import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { newLand, scale, axis, spot } from '../model.mjs';
import { TYPES, COUNTRY } from '../types.mjs';
const here = new URL('../', import.meta.url).pathname, S = JSON.parse(readFileSync(`${here}sites.json`, 'utf8'));
const py = (code) => JSON.parse(execFileSync('python3', ['-B', '-c', `import sys, json, datetime as dt; sys.path.insert(0, ${JSON.stringify(here)}); from choose import *\nF = lambda d, c=5: {'properties': {'datetime': d + 'T10:00:00Z', 'eo:cloud_cover': c}}\n${code}`], { encoding: 'utf8' }));

test('the pass with clouds loses, a year without a clear one is left out', () => {
  const c = (day, bright, haze = 0.02, off = 5) => ({ day, bright, pale: bright, dark: 0, haze, off }), years = { 2019: [c('2019-07-10', 0.0), c('2019-07-15', 0.08, 0.02, 0)], 2020: [c('2020-07-14', 0.2)], 2021: [c('2021-07-14', 0.001, 0.09), c('2021-08-20', 0.004, 0.02, 36)], ...Object.fromEntries([2022, 2023, 2024].map((y) => [y, [c(`${y}-07-14`, 0.002)]])) };
  const run = (y) => py(`print(json.dumps({k: v['day'] for k, v in yearly(json.loads(${JSON.stringify(JSON.stringify(y))}), 0.02).items()}))`);
  assert.deepEqual(run(years), { 2019: '2019-07-10', 2021: '2021-08-20', 2022: '2022-07-14', 2023: '2023-07-14', 2024: '2024-07-14' });
  assert.deepEqual(Object.keys(run({ 2020: years[2020], 2022: years[2022] })), ['2020', '2022'], 'in rainy places a few clouds are better than nothing');
});
test('the newest picture must be clean, otherwise it waits', () => {
  const n = (l) => py(`r = newest(json.loads(${JSON.stringify(JSON.stringify(l))}), 0.03); print(json.dumps(r and r['day']))`);
  assert.equal(n([{ day: '2026-12-20', bright: 0.05, pale: 0.05, haze: 0.03 }, { day: '2026-12-05', bright: 0.01, pale: 0.01, haze: 0.04 }, { day: '2026-11-05', bright: 0, pale: 0, haze: 0.02 }]), '2026-12-05'); assert.equal(n([{ day: '2026-12-20', bright: 0, pale: 0, haze: 0.09 }]), null);
});
test('seasons run across New Year, and the southern summer is January', () => {
  assert.deepEqual(py(`print(json.dumps([apart(dt.date(2026, 1, 5), 350), apart(dt.date(2026, 12, 16), 350), anchor({'lat': -33.9}), anchor({'lat': 52.4}), anchor({'lat': 25}), anchor({'lat': 52, 'season': 120})]))`), [20, 0, 15, 196, 350, 120]);
});
test('one picture a year stays, plus the newest', () => {
  assert.deepEqual(py(`print(json.dumps(thin(['2025-07-10', '2025-12-02', '2026-07-20', '2026-11-03', '2026-12-20'], 196)))`), ['2025-07-10', '2026-07-20', '2026-12-20']);
  assert.deepEqual(py(`print(json.dumps([pair(['2017-07-10', '2026-07-20', '2026-12-20'], 52, 196), pair(['2017-12-10', '2025-12-20', '2026-09-02'], 25, 350)]))`), [['2017-07-10', '2026-07-20'], ['2017-12-10', '2026-09-02']], 'summer is not compared with winter where winters are white');
});
test('new land is counted from the water, tides do not count', () => {
  const p = (l) => l.map((water, i) => ({ d: `${2017 + i}-12-15`, water }));
  assert.deepEqual(newLand(p([80, 81, 80, 60, 50, 50, 49]), 10), { from: '2017', km2: 30 }); assert.equal(newLand(p([80, 70, 80, 75, 78, 70, 79]), 10).km2, 0, 'mud flats that come and go'); assert.equal(newLand(p([80, 50]), 10), null);
  assert.equal(newLand(p([5, 5, 5, 20, 30, 30, 30]), 10).km2, -25, 'a lake that fills');
});
test('scale bar, time axis and coordinates', () => {
  assert.equal(scale(10), 2); assert.equal(scale(22), 5); assert.equal(scale(4), 1); assert.equal(spot(-33.88, 150.71), '33.8800° S, 150.7100° E');
  const a = axis(['2017-07-01', '2018-07-01', '2026-07-01', '2026-12-20']); assert.deepEqual([a[0].at, a.at(-1).at, a[0].label, a.at(-1).label], [0, 100, '2017', '']);
});
test('every building site has its text, and the text keeps to the rules', () => {
  assert.ok(S.length > 100); assert.equal(new Set(S.map((s) => s.slug)).size, S.length);
  for (const s of S) {
    assert.ok(TYPES[s.type] && COUNTRY[s.country], `${s.slug}: type or country`); assert.ok(s.what.length > 90 && s.look.length > 70, `${s.slug}: text too short`); assert.ok(s.km >= 2 && s.km <= 30 && Math.abs(s.lat) < 70, s.slug);
    assert.ok(!/[–—]/.test(s.what + s.look + JSON.stringify(s.dates)), `${s.slug}: dash`); assert.ok(s.dates.length && s.dates.every(([d, t]) => /(19|20)\d\d$/.test(d) && t.length > 5 && Number(d.slice(-4)) <= 2026), `${s.slug}: dates`); assert.ok(s.wiki ? /^https:\/\/en\.wikipedia\.org\/wiki\/[^ ]+$/.test(s.wiki) : s.source?.length > 5, `${s.slug}: where the dates come from`);
  }
});
