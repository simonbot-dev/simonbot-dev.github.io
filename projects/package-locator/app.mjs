// Runs on Neon: the diary. Which repository started or stopped serving a release (the kit's ledger), which package names came and went in
// each release, and what we once looked up (why something was removed, what Homebrew dropped). The lists themselves are read in the workflow.
import { app } from '../../kit/app.mjs';
import { looks, job, snapshot } from '../../kit/collect.mjs';
import { sql } from '../../kit/db.mjs';
import schema from './schema.sql';
export const jobs = {
  looks: looks({ main: 'seen', keep: 0.7 }),
  /** {day, releases: {code: number of names}, groups: {"noble resolute": "name name ..."}} */
  names: async (req) => { const b = await req.json(); return job('names', async () => (await sql('select take_names($1::date, $2::jsonb, $3::jsonb) as r', [b.day, JSON.stringify(b.releases), JSON.stringify(b.groups)]))[0].r); },
  /** {day, kind, rows: [{key, data}]} */
  keep: async (req) => { const b = await req.json(); return job(`keep ${b.kind}`, async () => { await sql(`insert into kept(kind, key, data, first_day, last_day) select $2, x->>'key', x->'data', $1::date, $1::date from jsonb_array_elements($3::jsonb) x
    on conflict (kind, key) do update set data=excluded.data, last_day=excluded.last_day`, [b.day, b.kind, JSON.stringify(b.rows)]); return { rows: b.rows.length }; }); },
  /** which removal reasons are known already, and how old the answers are */
  known: async () => ({ reasons: Object.fromEntries((await sql("select key, last_day::text d from kept where kind='why'")).map((r) => [r.key, r.d])) }),
};
export const exportData = async () => ({ ...(await snapshot()), ...(await sql(`select json_build_object(
  'names', (select coalesce(json_agg(json_build_array(day, code, name, here) order by day desc, code, name),'[]') from (select * from name_event order by day desc limit 60000) e),
  'watched', (select coalesce(json_object_agg(code, since),'{}') from watched),
  'kept', (select coalesce(json_agg(json_build_array(kind, key, data, first_day, last_day)),'[]') from kept)) as x`))[0].x });
export default app({ jobs, schema, exportData });
