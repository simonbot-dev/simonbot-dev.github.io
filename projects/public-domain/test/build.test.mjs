import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, writeFileSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { plain, find } from '../search.mjs';
const row = (id, name, death, works = [], page = name.toLowerCase().replace(/[^a-z]+/g, '-'), flags = '') => [id, name, name, 1880, death, [], 'lit', flags, 100, null, null, null, page, page, works];
const crowd = []; for (let y = 1943; y <= 1995; y++) for (let i = 0; i < 4; i++) crowd.push(row(`Q9${y}${i}`, `Person ${'abcd'[i]}${String.fromCharCode(97 + (y % 26))}${String.fromCharCode(97 + ((y >> 3) % 26))}`, `${y}-02-0${i + 1}`, [[`w${y}${i}`, `Work ${y}${i}`, `Werk ${y}${i}`, y - 25, 9, 0, []]], null));
const people = [row('Q1', 'Bertolt Brecht', '1956-08-14', [['w1', 'The Threepenny Opera', 'Die Dreigroschenoper', 1928, 60, 0, [['Kurt Weill', 1950], ['Elisabeth Hauptmann', 1973]]], ['w2', 'Mother Courage', 'Mutter Courage', 1941, 40, 0, []]]), row('Q2', 'George Orwell', '1950-01-21', [['w3', 'Nineteen Eighty-Four', '1984', 1949, 90, 0, []]], 'george-orwell', 'a'), ...crowd];
const d = mkdtempSync(join(tmpdir(), 'pd-')), build = (day, dataDay = '2026-12-29') => { writeFileSync(join(d, 'a.json'), JSON.stringify({ day: dataDay, people })); return execFileSync(process.execPath, ['projects/public-domain/build.mjs', join(d, 'out')], { env: { ...process.env, DATA: join(d, 'a.json'), META: join(d, 'meta.json'), DAY: day } }).toString(); };
const page = (p) => readFileSync(join(d, 'out', p, 'index.html'), 'utf8').replace(/<style>[\s\S]*?<\/style>/g, '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');

test('before New Year: Brecht is announced, joint works follow the last death', () => {
  build('2026-12-29'); const en = page('author/bertolt-brecht'), de = page('de/bertolt-brecht');
  assert.match(en, /enter the public domain in Germany, the UK and most of the EU on 1 January 2027, 70 years after the death on 14 August 1956/); assert.match(en, /Elisabeth Hauptmann \(†\s1973\); Germany and EU: 1 January 2044/);
  assert.match(de, /am 1\. Januar 2027 gemeinfrei/); assert.match(en, /everything published up to 1930 is free there, Mother Courage \(1941\) follows on 1 January 2037/);
});
test('on 1 January the same data say that it has happened', () => {
  build('2027-01-01'); assert.match(page('author/bertolt-brecht'), /have been free in Germany, the UK and most of the EU since 1 January 2027/); assert.match(page('de/bertolt-brecht'), /seit dem 1\. Januar 2027 gemeinfrei/); assert.match(page('year/2027'), /who and what became free/); assert.match(page(''), /since 1 January 2027/);
});
test('the same data can be built again on any later day, and the health check sees how old they are', () => { build('2027-01-15'); assert.doesNotMatch(build('2027-01-20'), /stays as it is/); assert.equal(JSON.parse(readFileSync(join(d, 'meta.json'))).checked, '2026-12-29'); });
test('data that shrank are refused', () => { const all = people.splice(100); assert.match(build('2027-02-01', '2027-02-01'), /fell from/); people.push(...all); });
test('assistants get the same answers', async () => {
  writeFileSync(join(d, 'meta.json'), '{}'); build('2026-12-29'); process.env.PUBLIC = 'yes'; const real = globalThis.fetch; globalThis.fetch = async () => new Response(readFileSync(join(d, 'out', 'authors.json')));
  const app = (await import('../mcp.mjs')).default, call = async (name, args) => (await (await app.fetch(new Request('https://m/', { method: 'POST', body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name, arguments: args } }) }))).json()).result.structuredContent;
  const r = await call('author_status', { name: 'orwell', country: 'spain' }); assert.equal(r.countries.Spain, 'free from 2031-01-01'); assert.equal(r.works_usa[0].free_in_usa, '2045-01-01 at the latest');
  assert.ok((await call('free_in_year', { year: 2027 })).people.some((p) => p.startsWith('Bertolt Brecht'))); assert.equal((await call('author_status', { name: 'Nobody' })).found, false); globalThis.fetch = real;
});
test('co-authors named by the publisher replace those at Wikidata', () => {
  people.push(['Q38757', 'Test Brecht', 'Test Brecht', 1898, '1956-08-14', [], 'lit', '', 90, null, null, null, 'test-brecht', 'test-brecht', [['Q555959', 'Szechwan', 'Sezuan', 1953, 20, 0, [['Ruth Berlau', 1974]]], ['Q357328', 'Saint Joan', 'Johanna', 1932, 20, 0, []]]]);
  build('2026-12-29'); people.pop(); const t = page('author/test-brecht'); assert.doesNotMatch(t, /Berlau/); assert.match(t, /Hauptmann \(†\s1973\); Germany and EU: 1 January 2044/);
});
test('the search box forgives hyphens, accents and word order', () => {
  const rows = [['Antoine de Saint-Exupéry', '1900–1944', 'a/'], ['Winnie-the-Pooh', 'A. A. Milne', 'b/'], ['H. P. Lovecraft', '1890–1937', 'c/'], ['Stanisław Lem', '1921–2006', 'd/']], first = (q) => find(rows, q, plain)[0]?.[2];
  assert.equal(first('saint exupery'), 'a/'); assert.equal(first('milne pooh'), 'b/'); assert.equal(first('hp love'), 'c/'); assert.equal(first('Stanislaw Lem'), 'd/'); assert.equal(first('xyz'), undefined); assert.equal(first(' '), undefined);
});
