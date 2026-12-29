import test from 'node:test';
import assert from 'node:assert/strict';
import { row, stations, split, digest, curve, seasonOf, doy } from '../dwd.mjs';
import { season, waves, share, steady } from '../season.mjs';
import { dm, dmy, versus, rough, state, colour } from '../model.mjs';
import { PLANTS, SEASONS, WANT } from '../plants.mjs';
import { ANIMALS, LANDS } from '../animals.mjs';

test('one report of the weather service', () => {
  assert.deepEqual(row('        7501;          1954;             10;              127;              5;       19540220;                1;     51;eor;      '), { st: 7501, y: 1954, o: 127, p: 5, date: '19540220', day: 51 });
  assert.equal(row('Stations_id; Referenzjahr; Qualitaetsniveau; Objekt_id; Phase_id; Eintrittsdatum;Eintrittsdatum_QB; Jultag;eor;'), null);
  assert.equal(row('7501;1954;10;127;5;19540220;5;51;eor;'), null, 'doubtful values stay out');
  assert.equal(row('9005; 2027; 1; 113; 5; 20261222; 1; -10;eor;').day, -10, 'hazel before New Year belongs to the coming season');
});
test('stations carry place, height and state', () => {
  const s = stations('Stations_id;Stationsname;geograph.Breite;geograph.Laenge;Stationshoehe;a;b;c;d;e;Bundesland;eor;\n07502 ;Kiel-Pries ; 54.4000 ; 10.1500 ; 25 ;70;Hügelland ;7020;Ostholstein ;31.12.1998 ;Schleswig-Holstein ;eor;\n1;kaputt;0;0;0;;;;;;X;eor;');
  assert.equal(s.size, 1); assert.deepEqual(s.get(7502), { lat: 54.4, lon: 10.15, alt: 25, land: 'Schleswig-Holstein' });
});
// 40 places, each with its own lateness; every year two days earlier per decade; the late places stop in 1990, new early ones start
const obs = []; for (let s = 1; s <= 40; s++) for (let y = 1961; y <= 2026; y++) { const late = s <= 20; if (late ? y <= 1995 : y >= 1985) obs.push([s, y, Math.round((late ? 110 : 90) - (y - 1961) * 0.2 + (s % 5))]); }
const st = new Map(Array.from({ length: 40 }, (_, i) => [i + 1, { lat: 48 + (i % 10) * 0.6, lon: 8 + (i % 5), alt: i < 20 ? 500 : 100, land: i < 20 ? 'Bayern' : 'Hessen' }]));
test('a change of observers is not mistaken for a change of nature', () => {
  const f = split(obs), y = (a) => f.Y.get(a); assert.ok(Math.abs(y(2026) - y(1961) + 13) < 1, `true shift is -13 days, got ${y(2026) - y(1961)}`);
  const d = digest(obs.flatMap((o) => [o]), st, 2026); assert.equal(d.last, 1995, 'years with under 25 reports say nothing about the country');
  const big = digest(obs.flatMap(([s, a, x]) => [[s, a, x], [s + 100, a, x]]), new Map([...st, ...[...st].map(([k, v]) => [k + 100, v])]), 2026);
  assert.ok(big.recent < big.past - 7 && big.recent > big.past - 12); assert.ok(big.lands.Bayern[0] - big.lands.Hessen[0] >= 19); assert.ok(big.per100 > 4.5 && big.per100 < 5.5);
});
test('how reports usually come in, and which season a day belongs to', () => {
  const c = curve(obs.flatMap(([s, y, x]) => Array.from({ length: 4 }, (_, i) => [s + i * 100, y, x])), [2020, 2021, 2022, 2023, 2024, 2025]); assert.ok(c.share[0] < 400 && c.share.at(-1) > 990);
  assert.equal(seasonOf('2026-12-29', 36), 2027); assert.equal(seasonOf('2026-12-29', 313), 2026); assert.equal(seasonOf('2026-04-01', 119), 2026); assert.equal(doy('2026-12-27', 2027), -4);
});
test('state of a plant around the year', () => {
  const e = { slug: 'x', recent: 36, early: 8, late: 57, years: [[2025, 45, 900], [2026, 40, 600]], daily: { from: -10, share: Array.from({ length: 90 }, (_, i) => Math.min(1000, i * 12)), expect: 280 } }, now = (n, mid) => ({ events: { x: { y: 2027, n, first: -5, last: n ? -4 : null, mid, days: [] } } });
  assert.equal(state(e, now(15, null), '2026-12-29').s, 'laeuft'); assert.equal(state(e, now(0, null), '2026-12-29').s, 'kommt'); assert.equal(state(e, now(270, 30), '2027-03-20').s, 'vorbei');
  const f = { ...e, daily: undefined, slug: 'y' }; assert.equal(state(f, now(0), '2026-12-01').s, 'kommt'); assert.equal(state(f, now(0), '2027-01-20').s, 'zeit'); assert.equal(state(f, now(0), '2026-12-01').past.y, 2026);
});
const bell = (mid, wide, high, base = 0) => Array.from({ length: 366 }, (_, i) => Math.round(base + high * Math.exp(-(((i - mid) / wide) ** 2))));
test('a summer bird: many reports in May are not an arrival in May', () => {
  const group = bell(130, 40, 5000, 1500), own = group.map((g, i) => (i > 100 && i < 260 ? Math.round(g * 0.02) : 0)), years = Object.fromEntries([2019, 2020, 2021, 2022, 2023, 2024].map((y) => [y, own])), s = season({ all: own, years, lands: {} }, { all: group, years: Object.fromEntries(Object.keys(years).map((y) => [y, group])) }, 'sommer');
  assert.ok(Math.abs(s.here - 102) <= 4, `here ${s.here}`); assert.ok(s.first < s.here && Math.abs(s.gone - 260) <= 6); assert.equal(s.years.length, 6); assert.ok(s.lowest === 0);
});
test('an insect: a counting weekend does not move the peak', () => {
  const own = bell(175, 12, 60), g = bell(180, 60, 4000, 50), flood = (a, f) => a.map((x, i) => (i >= 215 && i <= 221 ? x * f : x)), late = bell(218, 40, 20), y = {}, gy = {}; for (let k = 2018; k < 2026; k++) { y[k] = flood(own.map((x, i) => x + late[i]), 6); gy[k] = flood(g, 6); }
  const s = season({ all: y[2020], years: y, lands: {} }, { all: gy[2020], years: gy }, 'flug'); assert.ok(Math.abs(s.peak - 176) <= 4, `peak ${s.peak}`);
});
test('cranes pass twice', () => { const [a, b] = waves(bell(50, 15, 80).slice(0, 365).map((x, i) => x + 100 * Math.exp(-(((i - 300) / 15) ** 2))), 80); assert.ok(Math.abs(a.top - 51) <= 2 && Math.abs(b.top - 301) <= 2 && b.from > 280 && b.to < 320); });
test('steady attention removes a flood', () => { const a = Array(365).fill(100); for (let i = 126; i < 134; i++) a[i] = 900; assert.ok(Math.max(...steady(a)) <= 116); assert.equal(share(a, a)[200], 1); });
test('words', () => { assert.equal(dm(-4), '27. Dezember'); assert.equal(dmy(-4, 2027), '27. Dezember 2026'); assert.equal(versus(-1.2), 'einen Tag früher als'); assert.equal(versus(0.3), 'genau wie'); assert.equal(rough(119), 'Ende April'); assert.match(colour(200), /^#[0-9a-f]{6}$/); });
test('lists are complete and unique', () => {
  const slugs = [...PLANTS, ...ANIMALS].map((x) => x.slug); assert.equal(new Set(slugs).size, slugs.length); assert.equal(new Set([...PLANTS, ...ANIMALS].map((x) => x.q)).size, slugs.length); assert.equal(LANDS.length, 16);
  for (const [, s] of SEASONS) assert.ok(PLANTS.some((p) => p.slug === s), s); for (const p of PLANTS) { assert.ok(p.q.endsWith('?') && p.live && p.says && p.tag, p.slug); assert.ok(p.keys.every((k) => WANT.has(k))); }
});
