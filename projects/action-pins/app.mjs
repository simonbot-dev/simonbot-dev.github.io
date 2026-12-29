// Runs on Neon. The looks themselves happen in the GitHub workflow (fetch.mjs), where the API allows enough requests.
import { app } from '../../kit/app.mjs';
import { looks } from '../../kit/collect.mjs';
import { sql } from '../../kit/db.mjs';
/** The build needs only the changes, not the thousands of tags that stayed where they were. */
export async function exportData() {
  const [r] = await sql(`select json_build_object('day', (select max(last_ok) from checked), 'since', (select min(first_ok) from checked), 'tags', (select count(*) from fact where kind='tag' and ended_on is null),
    'moves', (select coalesce(json_agg(json_build_array(e.day, s.key, e.item, e.old, e.new) order by e.day desc, e.id desc),'[]') from event e join subject s on s.id=e.subject_id where e.kind='tag' and e.old is not null),
    'runs', (select coalesce(json_agg(json_build_object('at',started_at,'ok',ok,'stats',stats,'note',note)),'[]') from (select * from run order by id desc limit 6) r), 'db_bytes', pg_database_size(current_database())) as x`);
  return r.x;
}
export default app({ jobs: { looks: looks() }, exportData });
