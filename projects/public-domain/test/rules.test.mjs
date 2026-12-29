import test from 'node:test';
import assert from 'node:assert/strict';
import { COUNTRIES, statusOf, usFree, usLine } from '../rules.mjs';
import { death, wanted, counts, plausibleYear } from '../fetch.mjs';
import { yearsIn, settle } from '../tools/second.mjs';
import { RULE } from '../texts.mjs';
const y = (died, id, more = {}, now = 2026) => { const x = statusOf({ died, ...more }, now).find((s) => s.c.id === id); return x.open ? 'open' : x.least ? `${x.year}+` : x.free ? (x.date ? `free ${x.year}` : 'free') : x.year; };

test('the dates people will look up first', () => {
  // Bertolt Brecht, died 14 August 1956
  assert.equal(y(1956, 'germany'), 2027); assert.equal(y(1956, 'switzerland'), 2027); assert.equal(y(1956, 'united-kingdom'), 2027);
  assert.equal(y(1956, 'spain'), 2037); assert.equal(y(1956, 'canada'), 'free 2007'); assert.equal(y(1956, 'australia'), 2027); assert.equal(y(1956, 'india'), 'free 2017');
  // George Orwell, died 21 January 1950
  assert.equal(y(1950, 'germany'), 'free 2021'); assert.equal(y(1950, 'spain'), 2031); assert.equal(y(1950, 'australia'), 'free 2001');
  assert.equal(y(1956, 'germany', {}, 2027), 'free 2027');
});
test('longer terms do not bring back what was already free', () => {
  assert.equal(y(1971, 'canada'), 'free 2022'); assert.equal(y(1972, 'canada'), 2043);
  assert.equal(y(1954, 'australia'), 'free 2005'); assert.equal(y(1955, 'australia'), 'free 2026');
  assert.equal(y(1967, 'japan'), 'free 2018'); assert.equal(y(1968, 'japan'), 2039);
  assert.equal(y(1962, 'south-korea'), 'free 2013'); assert.equal(y(1963, 'south-korea'), 2034);
  assert.equal(y(1942, 'switzerland'), 'free 1993'); assert.equal(y(1943, 'switzerland'), 'free 2014');
});
test('odd cases get no invented date', () => {
  assert.equal(y(1944, 'france', { fr: true }), 'open'); assert.equal(y(1918, 'france', { fr: true }), 'free'); assert.equal(y(1937, 'france', { composer: true, old: true }), 'free'); assert.equal(y(1953, 'france', { composer: true, old: true }), 'open'); assert.equal(y(1971, 'france', { composer: true, old: true }), '2042+');
  assert.equal(y(1961, 'japan', { allied: true, old: true }), 'open'); assert.equal(y(1956, 'japan', { allied: true, old: true }), 'free'); assert.equal(y(1957, 'japan', { allied: true, old: true, long: true }), 'open'); assert.equal(y(1956, 'japan'), 'free 2007'); assert.equal(y(1973, 'japan', { allied: true, old: true }), '2044+');
  assert.equal(y(1987, 'spain', { before1987: false }), 2058); assert.equal(y(1987, 'spain', { before1987: true }), 2068);
  assert.equal(statusOf({ died: 1980 }, 2026).find((s) => s.c.id === 'new-zealand').changing, true);
});
test('the USA count from publication', () => { assert.equal(usLine(2026), 1930); assert.equal(usLine(2027), 1931); assert.equal(usFree(1931), 2027); assert.equal(usFree(1949), 2045); assert.equal(usFree(1978), null); });
test('dates of death', () => {
  const s = (t, prec = 11, rank = 'NormalRank') => ({ t: `${t}T00:00:00Z`, prec, rank });
  assert.deepEqual(death([s('1956-08-14')]), { day: '1956-08-14', alt: [] });
  assert.equal(death([s('1956-08-14'), s('1956-01-01', 9)]).day, '1956-08-14');
  assert.equal(death([s('1956-08-14'), s('1956-08-15')]).day, '1956-08');
  assert.equal(death([s('1950-01-01'), s('1951-01-01')]).day, null, 'two years of equal rank: no date');
  assert.deepEqual(death([s('1950-01-01'), s('1951-03-01', 11, 'PreferredRank')]), { day: '1951-03-01', alt: [1950] });
  assert.equal(death([s('1950-01-01', 7)]).day, null, 'only a century');
});
test('films, editions and characters are not works of an author', () => { assert.equal(wanted(['film'], 't'), false); assert.equal(wanted(['literary character'], 'a'), false); assert.equal(wanted(['painting'], 'a'), true); assert.equal(wanted(['literary work', 'novel'], 't'), true); assert.equal(wanted(['literary work', 'novel'], 'm'), false, 'the film composer did not write the novel'); assert.equal(wanted([], 't'), true); });
test('a film composer does not prolong a novel, a librettist does prolong an opera', () => { assert.equal(counts(['novel'], 't', 'music'), false); assert.equal(counts(['novel'], 't', 'author'), true); assert.equal(counts(['opera'], 'm', 'words'), true); assert.equal(counts(['play', 'musical'], 't', 'music'), true); });
test('a new edition of 2011 is not the first publication', () => { assert.equal(plausibleYear(2011, 1983), false); assert.equal(plausibleYear(1952, 1924), true); assert.equal(plausibleYear(1990, 2002), true); });
test('every country has its text in both languages and an official link', () => { for (const c of COUNTRIES) { assert.ok(RULE[c.id].en.length && RULE[c.id].en.length === RULE[c.id].de.length, c.id); assert.match(c.law[1], /^https:/); } });
test('years of publication get a second opinion', () => {
  assert.deepEqual(yearsIn(['Category:1967 Russian novels', 'Category:Novels set in 1928', 'Category:1967 films', 'Category:1891 births', 'Category:1966 fantasy novels']), [1966, 1967]);
  assert.equal(settle(1928, [1966, 1967], false), 1966, 'the later year wins: too early would be the worse mistake'); assert.equal(settle(1918, [1916], false), 1916); assert.equal(settle(1949, [1939], true), 1949, 'plays are filed by first night, not by print'); assert.equal(settle(1925, [], false), 1925);
});
