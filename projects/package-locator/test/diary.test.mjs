// The diary of names, on a real Postgres (TEST_DATABASE_URL, a throwaway database). Skipped where there is none.
import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const url = process.env.TEST_DATABASE_URL, skip = !url && 'no TEST_DATABASE_URL'; process.env.DATABASE_URL = url; process.env.PG_MODULE = 'pg';
const { sql, migrate, close } = await import('../../../kit/db.mjs'); after(close);
const base = Array.from({ length: 21000 }, (_, i) => `p${i}`).join(' ');
const put = (day, both, onlyNew = '', n = 21000) => sql('select take_names($1::date,$2::jsonb,$3::jsonb) r', [day, JSON.stringify({ old: n, new: n }), JSON.stringify({ 'old new': `${base} ${both}`.trim(), ...(onlyNew && { new: onlyNew }) })]);
const events = () => sql('select day::text, code, name, here from name_event order by 1,2,3');
test('names coming and going are dated, the first look is no news, twice a day is harmless', { skip }, async () => {
  await sql('drop table if exists name_now, watched, name_event, kept'); await migrate(readFileSync(new URL('../schema.sql', import.meta.url), 'utf8'));
  await put('2027-01-01', 'neofetch'); assert.deepEqual(await events(), []);
  await put('2027-01-02', '', 'fastfetch'); const e = [{ day: '2027-01-02', code: 'new', name: 'fastfetch', here: true }, { day: '2027-01-02', code: 'new', name: 'neofetch', here: false }, { day: '2027-01-02', code: 'old', name: 'neofetch', here: false }];
  assert.deepEqual(await events(), e); await put('2027-01-02', '', 'fastfetch'); assert.deepEqual(await events(), e);
  await assert.rejects(put('2027-01-03', '', '', 15000), /much shorter/); assert.deepEqual(await events(), e);
});
