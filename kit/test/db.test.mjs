import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const url = process.env.TEST_DATABASE_URL, skip = !url && 'no TEST_DATABASE_URL'; // a throwaway database
process.env.DATABASE_URL = url; process.env.PG_MODULE = 'pg';
const { sql, migrate, close } = await import('../db.mjs'), { collect, setSubjects, snapshot, looks } = await import('../collect.mjs');
after(close);
const reset = async (n = 40) => { await sql('drop table if exists event, fact, checked, run, subject cascade'); for (let i = 0; i < 2; i++) await migrate(readFileSync(new URL('../ledger.sql', import.meta.url), 'utf8'));
  await setSubjects(Array.from({ length: n }, (_, i) => ({ key: `s${i}`, data: { i } }))); };
const world = (f) => async (s) => ({ main: { status: 'ok', facts: f(s.key) } }), look = (day, f, o = {}) => collect({ day, one: typeof f === 'function' ? world(f) : f.one, main: 'main', batch: 15, ...o });
const events = () => sql('select day::text, s.key, kind, item, old, new from event e join subject s on s.id=e.subject_id order by e.id');

test('first look is no news; a change is dated and keeps old and new; the same day twice is harmless', { skip }, async () => {
  await reset(); const v = (x) => (k) => [['ver', '', k === 's3' ? x : '1'], ['tag', 'v1', 'aaa']];
  assert.equal((await look('2027-01-01', v('1'))).ok, true); assert.deepEqual(await events(), []);
  assert.equal((await look('2027-01-01', v('1'))).stats.todo, 0);
  await look('2027-01-02', v('2')); assert.deepEqual(await events(), [{ day: '2027-01-02', key: 's3', kind: 'ver', item: '', old: '1', new: '2' }]);
  const s = await snapshot(); assert.equal(s.facts.length, 81); assert.equal(s.day, '2027-01-02'); assert.equal(s.events.length, 1); assert.ok(s.runs.length);
  assert.equal(s.facts.filter((f) => f[0] === 4 && f[1] === 'ver' && !f[6])[0][3], '2');
});
test('there and back on one day leaves no trace; twice in a day keeps the last value', { skip }, async () => {
  await reset(); const one = (x) => [{ id: 1, parts: { main: { status: 'ok', facts: [['ver', '', x]] } } }], put = (d, x) => sql('select ingest($1,$2::jsonb)', [d, JSON.stringify(one(x))]);
  await put('2027-01-01', 'a'); await put('2027-01-02', 'b'); await put('2027-01-02', 'c');
  assert.deepEqual((await events()).map((e) => [e.old, e.new]), [['a', 'c']]);
  await put('2027-01-02', 'a'); assert.deepEqual(await events(), []);
  assert.deepEqual((await sql("select value from fact where ended_on is null")).map((r) => r.value), ['a']);
});
test('gone only after three good looks without it, dated to the first; failed looks do not count', { skip }, async () => {
  await reset(); const v = (on) => (k) => [['x', 'base', ''], ...(k === 's5' && !on ? [] : [['x', 'extra', '']])];
  await look('2027-01-01', v(true)); await look('2027-01-02', v(false));
  await look('2027-01-03', { one: async (s) => { if (s.key === 's5') throw new Error('down'); return { main: { status: 'ok', facts: v(true)(s.key) } }; } });
  await look('2027-01-04', v(false)); assert.deepEqual(await events(), []);
  await look('2027-01-05', v(false)); assert.deepEqual((await events()).map((e) => [e.day, e.item, e.new]), [['2027-01-02', 'extra', null]]);
  await look('2027-01-09', v(true)); assert.equal((await events()).at(-1).new, ''); // it came back
});
test('mass changes, mass failures and mass disappearances are treated as our mistake', { skip }, async () => {
  await reset(); await look('2027-01-01', () => [['ver', '', '1'], ['b', '', 'x']]);
  const r = await look('2027-01-02', () => [['ver', '', '2'], ['b', '', 'y']]); assert.equal(r.ok, false); assert.match(r.note, /changed at once/);
  const f = await look('2027-01-02', { one: async () => { throw new Error('blocked'); } }); assert.equal(f.ok, false); assert.match(f.note, /only 0 of \d+/);
  for (const d of [3, 4, 5, 6]) var last = await look(`2027-01-0${d}`, () => [['b', '', 'x']]);
  assert.deepEqual(last.stats.held, [{ kind: 'ver', n: 40 }]); assert.deepEqual(await events(), []);
});
test('a new kind of fact is not news; a shrunken list is refused', { skip }, async () => {
  await reset(); await look('2027-01-01', () => [['a', '', '1']]); await look('2027-01-02', () => [['a', '', '1'], ['newrule', '', '1']]); assert.deepEqual(await events(), []);
  await look('2027-01-03', (k) => [['a', '', '1'], ['newrule', '', '1'], ...(k === 's1' ? [['newrule', 'second', '1']] : [])]); assert.equal((await events()).length, 1);
  await assert.rejects(setSubjects([{ key: 's1' }]), /kept the old list/); assert.equal((await sql('select count(*)::int n from subject where listed'))[0].n, 40);
});
test('the function sets up its own tables, runs a job and exports; other paths do not exist', { skip }, async () => {
  await sql('drop table if exists schema_version, extra, event, fact, checked, run, subject cascade'); const { app } = await import('../app.mjs');
  const a = app({ schema: 'create table if not exists extra(x int);', jobs: { hello: async () => ({ hi: 1 }) } }), call = async (m, p) => { const r = await a.fetch(new Request(`https://f${p}`, { method: m })); return [r.status, r.ok && await r.json()]; };
  assert.deepEqual(await call('POST', '/hello'), [200, { hi: 1 }]); assert.deepEqual((await call('GET', '/export'))[1].subjects, []); assert.equal((await call('POST', '/toString'))[0], 404); assert.equal((await call('GET', '/hello'))[0], 404);
  assert.deepEqual(await sql('select * from extra'), []);
});
test('looks made elsewhere go through the same rules', { skip }, async () => {
  await reset(3); const send = (b) => looks()({ json: async () => b }), row = (key, v) => ({ key, parts: { main: v ? { status: 'ok', facts: [['ver', '', v]] } : { status: 'down' } } });
  assert.equal((await send({ day: '2027-01-01', subjects: [{ key: 's0' }, { key: 's1' }, { key: 's2' }], rows: ['s0', 's1', 's2'].map((k) => row(k, '1')), last: true })).stats.done, 3);
  await send({ day: '2027-01-02', rows: [row('s0', '2'), row('s1', '1'), row('s2', '1')], last: true }); assert.deepEqual((await events()).map((e) => [e.key, e.new]), [['s0', '2']]);
  assert.equal((await send({ day: '2027-01-03', rows: [row('s0'), row('s1'), row('s2', '1')] })).ok, false);
});
