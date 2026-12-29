import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, writeFileSync, readFileSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import * as L from '../lib.mjs';
import { diary, addresses } from '../model.mjs';
import { subjectsOf } from '../subjects.mjs';
import { fee, free } from '../mcp.mjs';

const HEAD = 'Journal title,Journal URL,Journal ISSN (print version),Journal EISSN (online version),Languages in which the journal accepts manuscripts,Publisher,Country of publisher,Journal license,Average number of weeks between article submission and publication,APC,APC information URL,APC amount,Journal waiver policy (for developing country authors etc),Has other fees,Subjects,Last updated Date,Number of Article Records';
test('reads the journal list: quotes, commas and line breaks inside fields', () => {
  const [a, b, ...rest] = L.doaj(`\ufeff${HEAD}\r\nScientific Reports,https://www.nature.com/srep/,,2045-2322,English,Nature Portfolio,United Kingdom,"CC BY, CC BY-NC-ND",20,Yes,https://www.nature.com/srep/open-access,2490 EUR; 2850 USD; 2290 GBP,Yes,No,Medicine | Science,2026-03-17T11:26:53Z,203977\r\n"The ""New""\nJournal",javascript:x,1234-567X,,"German, English",P,"Korea, Republic of",,,No,,,No,No,Science: Mathematics: Instruments and machines: Electronic computers. Computer science,2025-01-01T00:00:00Z,\r\nno issn,,,,,,,,,No,,,,,,,\r\n`);
  assert.equal(a.fee, 'EUR2490;GBP2290;USD2850'); assert.deepEqual(a.subjects, ['Medicine and health', 'Science']); assert.equal(a.weeks, 20); assert.equal(a.licence, 'CC BY, CC BY-NC-ND');
  assert.equal(b.name, 'The "New"\nJournal'); assert.equal(b.fee, '0'); assert.equal(b.url, '', 'only web addresses become links'); assert.equal(b.country, 'South Korea'); assert.deepEqual(b.subjects, ['Science', 'Mathematics', 'Computer science']); assert.equal(rest.length, 0);
  assert.throws(() => L.doaj('Journal title,APC\nx,Yes\n'), /column missing/);
});
test('a fee without a usable amount is unknown, not free', () => { assert.equal(L.feeCode('Yes', ''), '?'); assert.equal(L.feeCode('Yes', '0 USD'), '?'); assert.equal(L.feeCode('No', ''), '0'); assert.equal(L.feeCode('', ''), '?'); });
test('sums up payments per journal and year, and never shows a year with fewer than five', () => {
  const row = (y, e, i = 'A U', p = 'Springer Science + Business Media') => `"${i}",${y},${e},"10.1/x",FALSE,"${p}","J, of X","2045-2322",NA,"2045-2322","2045-2322"`;
  const r = L.openapc(['"institution","period","euro","doi","is_hybrid","publisher","journal_full_title","issn","issn_print","issn_electronic","issn_l"', ...[100, 200, 300, 400, 1000].map((e) => row(2020, e)), ...[1, 2, 3, 4].map((e) => row(2021, e)), row(2020, 'NA'), row(2020, 0)].join('\n'));
  assert.equal(r.payments, 9); assert.equal(r.journals[0].publisher, 'Springer Nature'); assert.deepEqual(Object.keys(r.journals[0].years), ['2020']); assert.deepEqual(r.journals[0].years[2020], [5, 300, 140, 760]); assert.equal(r.journals[0].name, 'J, of X');
});
test('history stays in one currency and says where the lists did not name it', () => {
  const t = L.track([['2018-01-09', 'GBP1110'], ['2021-04-30', 'USD1990'], ['2023-12-07', 'EUR2090;GBP1890;USD2390'], ['2026-10-27', 'EUR2490;GBP2290;USD2850']]);
  assert.equal(t.cur, 'GBP'); assert.deepEqual(t.gaps, [['2021-04-30', '2023-12-07']]); assert.deepEqual(t.pts.at(-1), ['2026-10-27', 2290]); assert.equal(L.at(t.sound, '2018-06-01'), 1110); assert.equal(L.at(t.sound, '2017-06-01'), null); assert.ok(L.inGap(t, '2022-01-01')); assert.ok(!L.inGap(t, '2018-01-09'));
});
test('a jump of more than five times is a typing error, not a price rise', () => {
  assert.equal(L.change('USD200', 'USD2000').kind, 'odd'); const t = L.track([['2018-01-09', 'USD200'], ['2020-10-01', 'USD2000'], ['2024-03-28', 'USD2200']]); assert.ok(t.odd); assert.deepEqual(t.sound[0], ['2020-10-01', 2000]);
  assert.deepEqual(L.change('EUR10;USD100', 'EUR12;USD110'), { kind: 'up', cur: 'USD', from: 100, to: 110, share: 110 / 100 - 1 }); assert.equal(L.change('USD100', 'EUR90;USD100'), null); assert.equal(L.change('0', 'USD100').kind, 'starts'); assert.equal(L.change('?', 'USD100'), null); assert.equal(L.change('USD100', 'EUR90').kind, 'currency');
});
test('converts only with rates it has', () => { const r = { USD: 1.1, GBP: 0.8 }; assert.equal(L.usd('GBP80', r), 110); assert.equal(L.usd('EUR100', r), 110); assert.equal(L.usd('IRR7000000', r), null); assert.equal(L.usd('EUR5;USD100', r), 100); assert.equal(L.usd('0', r), null); });
test('the diary: changes in order, and a journal that left the list', () => {
  const d = diary({ subjects: [[1, '1111-1111', { issn: ['1111-1111', '2222-2222'] }, true], [2, '3333-3333', { issn: ['3333-3333'] }, false]], facts: [[1, 'fee', '', 'USD200', '2026-12-05', false, null], [1, 'fee', '', 'USD100', '2026-11-28', true, '2026-12-05'], [2, 'fee', '', '0', '2026-11-28', true, null]], checked: [[2, 'main', '2026-11-28', '2026-12-05', 'ok']] });
  assert.deepEqual(d.get('2222-2222').said, [['2026-11-28', 'USD100'], ['2026-12-05', 'USD200']]); assert.equal(d.get('1111-1111').last, null); assert.equal(d.get('3333-3333').last, '2026-12-05');
});
test('an address once given stays, also when the journal is renamed; equal names get their ISSN', () => {
  const j = (issn, name) => ({ issn: [issn], name, articles: 9000 }), l = [j('1111-1111', 'New Name'), j('2222-2222', 'Physics'), j('3333-3333', 'Physics')], m = addresses(l, { '1111-1111': 'old-name' });
  assert.equal(m['1111-1111'], 'old-name'); assert.deepEqual([m['2222-2222'], m['3333-3333']], ['physics', 'physics-3333-3333']);
});
test('subjects match whole headings only', () => assert.deepEqual(subjectsOf(['Science: Botany', 'Law: Islamic law']), ['Science', 'Botany', 'Law']));

const journals = Array.from({ length: 120 }, (_, i) => ({ issn: [`10${String(i).padStart(2, '0').slice(-2)}-${1000 + i}`], name: `Journal of ${['Alpha', 'Beta', 'Gamma', 'Delta', 'Epsilon', 'Zeta'][i % 6]} ${['Rocks', 'Rivers', 'Trees', 'Stars', 'Bees'][i % 5]} ${['A', 'B', 'C', 'D'][i % 4]}${i}`, url: 'https://example.org/', feeUrl: '', publisher: `House ${i % 7}`, country: 'Chile', fee: i % 2 ? '0' : `USD${1000 + i * 10}`, waiver: false, other: false, weeks: 5 + (i % 9), english: true, licence: 'CC BY', subjects: ['Science'], updated: '2026-01-01', articles: 7000 + i }));
const years = { 2020: [30, 900, 700, 1100], 2024: [30, 1500, 1000, 1900], 2026: [25, 1600, 1100, 2000] };
const input = (day, l = journals) => ({ day, checked: day, journals: l, money: { day, rates: { USD: 1.1, GBP: 0.8 } }, paid: { release: 'v1', released: '2026-12-01', payments: 300000, payers: 9, years, publishers: { 'House 0': { n: 85, years } }, subjects: {}, journals: [{ issn: l[0].issn, name: 'x', publisher: 'House 0', hybrid: false, n: 85, payers: 5, top: ['A U', 'B', 'C'], from: 2020, to: 2026, all: [85, 1200, 800, 1900], years }, { issn: ['9999-9999'], name: 'Paid Only <b>', publisher: 'House 0', hybrid: true, n: 85, payers: 2, top: ['A'], from: 2020, to: 2026, all: [85, 1200, 800, 1900], years }] } });
const facts = (day, l = journals) => ({ day, since: day, subjects: l.map((j, i) => [i + 1, j.issn[0], { issn: j.issn }, true]), facts: l.map((j, i) => [i + 1, 'fee', '', j.fee, day, true, null]), events: [], checked: [] });
test('builds a site, refuses a shrunken list and keeps addresses', () => {
  const d = mkdtempSync(join(tmpdir(), 'jf-')), keep = join(d, 'data'), out = join(d, 'out'), arch = join(d, 'a.tsv'); writeFileSync(arch, journals.filter((_, i) => !(i % 2)).map((j, i) => `${j.issn[0]}\t2018-01-09=USD${500 + i} 2024-03-28=USD900`).join('\n') + '\n');
  const run = (x, y) => { writeFileSync(join(d, 'in.json'), JSON.stringify(x)); writeFileSync(join(d, 'export.json'), JSON.stringify(y)); return execFileSync(process.execPath, ['projects/journal-fees/build.mjs', d, out], { env: { ...process.env, KEEP: keep, ARCHIVE: arch } }).toString(); };
  execFileSync('mkdir', ['-p', keep]); assert.match(run(input('2026-12-05'), facts('2026-12-05')), /"problems":0/);
  const page = readFileSync(join(out, 'journal', 'journal-of-alpha-rocks-a0', 'index.html'), 'utf8'); assert.match(page, /costs <strong>US\$1,000<\/strong> by the journal list of 5 December 2026/); assert.match(page, /paid a median of <strong>€1,600<\/strong> per article in 2026/); assert.match(page, /the price was US\$500/);
  const only = readFileSync(join(out, 'journal', 'paid-only-b', 'index.html'), 'utf8'); assert.match(only, /Paid Only &lt;b&gt; is a subscription journal/); assert.ok(!/undefined|NaN|null/.test(only.replace(/<script[\s\S]*?<\/script>/g, '')));
  assert.match(readFileSync(join(out, 'data', 'paid-LICENCE.txt'), 'utf8'), /Open Database License/); assert.ok(existsSync(join(keep, 'addresses.json')));
  assert.match(run(input('2026-12-12', journals.slice(0, 60)), facts('2026-12-12', journals.slice(0, 60))), /journals fell from 120 to 60/);
});
test('answers assistants, with list price and payments kept apart', () => {
  const d = { day: '2026-11-28', rows: [[['2045-2322'], 'Scientific Reports', 'Nature', 'EUR2490;USD2850', '2026-10-27', 1.063, 2026, 2792, 22, 'journal/scientific-reports/'], [['1422-0067'], 'Old Journal', 'M', '2024-03-28:CHF2900', '2023-12-07', null, null, null, null, null]] };
  const a = fee(d, 'scientific reports').journals[0]; assert.equal(a.list_price, '2490 EUR or 2850 USD'); assert.equal(a.median_paid_eur, 2792); assert.equal(fee(d, '1422-0067').journals[0].list_price_as_of, '2024-03-28'); assert.equal(fee(d, 'nothing').found, 0);
  assert.equal(free({ day: 'x', subjects: { Oncology: [['A', 'P', '1', false, 1, 1, ''], ['B', 'P', '2', true, 1, 1, '']] } }, 'oncology').journals[0].journal, 'B');
});
