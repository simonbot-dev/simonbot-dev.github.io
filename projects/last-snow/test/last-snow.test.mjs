import test from 'node:test';
import assert from 'node:assert/strict';
import { deflateRawSync } from 'node:zlib';
import { winter, waits, sure, winterOf, offset, dayAt, pack, F } from '../snow.mjs';
import * as US from '../us.mjs';
import * as DE from '../de.mjs';
import { facts, xmas } from '../facts.mjs';
import { white } from '../pages-us.mjs';
import { white as weiss } from '../pages-de.mjs';
import { find } from '../mcp.mjs';
import { settle } from '../fetch.mjs';

const lines = (t) => { const s = new Map(); for (const l of t.trim().split('\n')) US.add(s, l.trim()); return US.read(s); };
test('winters run from July to June, leap years included', () => {
  assert.equal(winterOf('2025-01-21'), 2024); assert.equal(winterOf('2025-07-01'), 2025);
  for (const d of ['2024-02-29', '2025-03-01', '2024-12-25']) assert.equal(dayAt(winterOf(d), offset(d)), d);
  assert.equal(offset('2026-12-25'), 177);
});
test('reads real lines of the American archive', () => { // Houston, January 2025
  const w = lines(`USW00012960,20250120,SNOW,5,,,W,
    USW00012960,20250121,SNOW,30,,,W,
    USW00012960,20250121,SNWD,0,T,,W,
    USW00012960,20250121,TMIN,-49,,,W,2400
    USW00012960,20260125,SNOW,0,T,,1,
    USW00012960,20250122,SNOW,99,,I,W,`);
  const a = w.get(2024), o = offset('2025-01-21');
  assert.deepEqual([a[o].s, a[o].t, a[o].n], [12, true, -4.9]); assert.equal(a[o - 1].s, 2);
  assert.equal(a[o + 1], undefined, 'a value that failed the quality check is not used');
  const t = w.get(2025)[offset('2026-01-25')]; assert.deepEqual([t.s, t.t], [0, true], 'a trace is flakes, not snow');
});
test('hail is not snow, presumed zeros are not readings', () => {
  assert.deepEqual([US.day({ SNOW: 18, TMIN: 150 }).s, US.day({ SNOW: 18, TMIN: 150 }).t], [0, false]); // Daytona Beach, 4 May 2005
  const p = US.day({ SNOW: 0, SNOW_: 'P', TMIN: -20, PRCP: 30 }); assert.deepEqual([p.s, p.k, p.r], [null, false, true]);
  assert.equal(US.day({ TMIN: 100, PRCP: 50 }).k, true, 'a warm night needs no snow reading');
});
test('reports of the last days fill gaps only', () => {
  const s = new Map(), l = US.reports({ features: [{ properties: { snow: 'T', snowdepth: 'M', precip: 0.07, low: 32 }, geometry: { coordinates: [-87.93, 41.99] } }] });
  assert.deepEqual(l[0].raw, { SNOW: 0, SNOW_: 'T', PRCP: 18, TMIN: 0 });
  assert.deepEqual(US.fill(s, '2026-12-28', l, [41.96, -87.93]), [-1, null]); assert.equal(US.fill(s, '2026-12-28', l, [41.96, -87.93]), null, 'nothing to fill the second time');
  assert.equal(US.fill(new Map(), '2026-12-28', l, [40, -87]), null, 'too far away');
});
test('the book of reports fills snow readings the archive lacks, and only those', async () => { // Lake Charles, 11 December 2008
  assert.deepEqual(US.entry({ snow: 0.4, snowdepth: 0, precip: 0.16, low: 33 }), [4, 0]); assert.deepEqual(US.entry({ snow: 'T', snowdepth: 'M', precip: 'T', low: 30 }), [-1, null]);
  assert.equal(US.entry({ snow: 'M', low: 30 }), null); assert.equal(US.entry({ snow: 20, precip: 0.1, low: 30 }), null, 'a typing error'); assert.equal(US.entry({ snow: 1, precip: 0.5, low: 60 }), null, 'hail');
  const s = new Map(); for (const l of ['USW00003937,20081211,TMIN,6,,,0,', 'USW00003937,20081211,PRCP,41,,,0,', 'USW00003937,20081212,TMIN,6,,,0,', 'USW00003937,20081212,PRCP,0,,,0,', 'USW00003937,20081213,SNOW,0,,,0,']) US.add(s, l);
  assert.deepEqual(US.gaps(s), ['2008-12-11']);
  const book = { asked: {}, days: {} }, d = US.read(US.merge(s, { '2008-12-11': [4, 0], '2008-12-13': [9, 9] })).get(2008), o = offset('2008-12-11'); assert.equal(d[o].s, 4); assert.equal(d[o + 2].s, 0);
  assert.deepEqual(US.prune(s, { '2008-12-11': [4, 0], '2008-12-14': [1, 1] }), { '2008-12-14': [1, 1] }); 
  const calls = [], get = async (u) => { calls.push(u.split('?')[1]); return u.includes('dt=') ? { features: [{ properties: { station: 'KLCH', snow: 0, low: 40 }, geometry: { coordinates: [-93.23, 30.12] } }] } : { results: [{ valid: '2008-12-11', snow: 0.4, snowdepth: 0, precip: 0.16, low: 33 }, { valid: '2008-12-12', snow: 5, precip: 1, low: 33 }] }; };
  const cities = [{ slug: 'lake-charles-la', at: [30.12, -93.23], parts: [['USW00003937']] }], raw = async () => { const m = new Map(); for (const l of ['USW00003937,20081211,TMIN,6,,,0,', 'USW00003937,20081211,PRCP,41,,,0,']) US.add(m, l); return m; };
  await US.backfill(book, cities, '2026-12-19', get, raw); assert.deepEqual(book, { codes: { KLCH: [30.12, -93.23] }, asked: { USW00003937: '2026-12-19' }, until: '2026-12-19', days: { USW00003937: { '2008-12-11': [4, 0] } } }); assert.deepEqual(calls, ['dt=2026-12-19', 'station=KLCH&year=2008']);
  await US.backfill(book, cities, '2026-12-20', get, raw); assert.equal(calls.length, 3, 'a station is not asked twice for the same years');
});
test('German table: missing values, kinds of precipitation, faulty depths', () => {
  const t = DE.table('STATIONS_ID;MESS_DATUM;QN_4; RSK;RSKF;SHK_TAG; TNK; TMK;eor\r\n 2667;20260216;1; 6.9; 6; 2; 0.4; 3.7;eor\r\n 2667;20260218;1; 2.4; 8; 0; 1.0; 3.5;eor\r\n 2667;20260710;1; 2.4; 8;-999; 12.0; 19.5;eor\r\n', ['RSK', 'RSKF', 'SHK_TAG', 'TNK', 'TMK']);
  assert.equal(t[2].SHK_TAG, undefined); const d = t.map(DE.day);
  assert.deepEqual([d[0].s, d[1].s, d[1].t, d[2].t], [2, 0, true, false], 'hail in July is not snow');
  const s = DE.store([['20041116', 0], ['20041117', 134], ['20041118', 0]].map(([day, SHK_TAG]) => ({ day, SHK_TAG, TMK: 8 }))); assert.equal(s.get(2004)[offset('2004-11-17')].d, null);
  assert.throws(() => DE.table('A;B\n1;2', ['RSK']), /columns changed/);
});
test('opens a zip file', () => {
  const name = Buffer.from('produkt_klima_tag.txt'), body = Buffer.from('hallo'), z = deflateRawSync(body), l = Buffer.alloc(30), c = Buffer.alloc(46), e = Buffer.alloc(22);
  l.writeUInt32LE(0x04034b50, 0); l.writeUInt16LE(name.length, 26); c.writeUInt32LE(0x02014b50, 0); c.writeUInt16LE(8, 10); c.writeUInt32LE(z.length, 20); c.writeUInt16LE(name.length, 28);
  e.writeUInt32LE(0x06054b50, 0); e.writeUInt16LE(1, 10); e.writeUInt32LE(l.length + name.length + z.length, 16);
  assert.equal(DE.unzip(Buffer.concat([l, name, z, c, name, e]), /^produkt/), 'hallo'); assert.throws(() => DE.unzip(Buffer.from('<html>'), /x/), /not a zip/);
});
const calm = { s: 0, t: false, d: 0, n: 3, k: true }, year = (y, o = {}) => winter(y, (i) => o[i] || calm);
test('waiting times skip winters that were badly observed', () => {
  const rows = [year(2000, { 200: { ...calm, s: 5 } }), year(2001), year(2002, { 190: { ...calm, s: 3 } })], w = waits(rows, '2003-06-01');
  assert.deepEqual([w[0].from, w[0].to, w[0].days], ['2001-01-17', '2003-01-07', 720]); assert.equal(w[1].open, true);
  const bad = winter(2001, (i) => (i > 150 && i < 220 ? undefined : calm)); assert.equal(sure(bad), false);
  assert.equal(waits([rows[0], bad, rows[2]], '2003-06-01').length, 1, 'no claim across the hole');
});
test('a neighbour stands in for a winter the main station missed', () => {
  const full = Array.from({ length: 366 }, () => calm), snowy = [...full]; snowy[200] = { ...calm, s: 40, t: true };
  const s = settle([new Map([[2000, full], [2001, full.slice(0, 130)]]), new Map([[2001, snowy]])], 2001, {}); assert.equal(s.rows[0].split(',').at(-1), '0'); assert.equal(s.rows[1].split(',').at(-1), '1'); assert.deepEqual(s.days, [['2002-01-17', 40, 0]]);
});
test('white Christmas follows the definition of each country', () => {
  assert.equal(white({ x25: 1 }), true); assert.equal(white({ x25: 0 }), false); assert.equal(white({ x25: null }), null);
  assert.equal(weiss({ x24: 3, x25: 2, x26: 1 }), true); assert.equal(weiss({ x24: 0, x25: 5, x26: 7 }), false); assert.equal(weiss({ x24: 3, x25: null, x26: 1 }), null); assert.equal(weiss({ x24: null, x25: 0, x26: 1 }), false);
});
test('a place that never had snow gets no invented date', () => {
  const r = (y, to) => [...pack(year(y)), 0].length && [...Array.from({ length: F.length }, (_, i) => pack(winter(y, () => calm, { to }))[i] ?? ''), 0].join(',');
  const f = facts({ parts: [['X', 'X', 0]], slug: 'x' }, { w: [2020, 2021, 2022, 2023].map((y) => r(y)), d: [], n: 0, m: [] }, { w: [r(2024, 180)], d: [], asOf: '2024-12-28', prelim: null });
  assert.equal(f.last, null); assert.equal(f.wait, null); assert.equal(f.count, 0); assert.equal(xmas(f, white).last, null); assert.equal(xmas(f, white).now, false);
});
test('assistants find cities by name, state and suburb', () => {
  const l = [{ city: 'Columbus', state: 'OH', country: 'US', also_for: [] }, { city: 'Columbus', state: 'GA', country: 'US', also_for: [] }, { city: 'Köln', state: 'Nordrhein-Westfalen', country: 'DE', also_for: ['Bonn'] }, { city: 'Dallas', state: 'TX', country: 'US', also_for: ['Fort Worth, TX'] }];
  assert.equal(find(l, 'columbus').length, 2); assert.equal(find(l, 'Columbus, GA')[0].state, 'GA'); assert.equal(find(l, 'Cologne')[0].city, 'Köln'); assert.equal(find(l, 'Bonn')[0].city, 'Köln'); assert.equal(find(l, 'Fort Worth')[0].city, 'Dallas'); assert.equal(find(l, 'Atlantis').length, 0);
});
