// Runs on Neon. Looks at every subject once a day, safely: see ledger.sql for what a look may change.
import { sql } from './db.mjs';

/** Wraps any job: writes a line into `run`, never throws. fn returns {ok?, note?, ...stats}. */
export async function job(name, fn) {
  const t0 = Date.now(), [{ id }] = await sql('insert into run(job) values ($1) returning id', [name]);
  let ok = true, note = null, stats = {};
  try { ({ ok = true, note = null, ...stats } = await fn()); } catch (e) { ok = false; note = String(e.message).slice(0, 500); }
  stats.seconds = Math.round((Date.now() - t0) / 1000);
  await sql('update run set finished_at=now(), ok=$2, stats=$3::jsonb, note=$4 where id=$1', [id, ok, JSON.stringify(stats), note]);
  console.log(name, ok, note, JSON.stringify(stats));
  return { ok, note, stats };
}

/** The list of subjects: [{key, data}]. Nothing is deleted; one that left the list is only marked. A shrunken list is refused. */
export async function setSubjects(list, { keep = 0.9, min = 1 } = {}) {
  const [{ n }] = await sql('select count(*)::int n from subject where listed');
  if (list.length < Math.max(min, n * keep)) throw new Error(`only ${list.length} subjects, had ${n}: kept the old list`);
  const p = JSON.stringify(list);
  await sql(`insert into subject(key, data) select x->>'key', coalesce(x->'data','{}') from jsonb_array_elements($1::jsonb) x
    on conflict (key) do update set data=excluded.data, listed=true`, [p]);
  const gone = await sql(`update subject s set listed=false where listed and not exists (select 1 from jsonb_array_elements($1::jsonb) x where x->>'key'=s.key) returning 1`, [p]);
  return { subjects: list.length, left: gone.length };
}

/** Daily look at all subjects. `one(subject)` returns {partName: {status: 'ok', facts: [[kind, item, value], ...]} | {status: 'why not'}}.
 *  Picks up where an earlier run stopped; a finished day is a no-op. `main` is the part that decides whether a subject is done today. */
export const collect = ({ day, one, main, parallel = 20, budgetMs = 13 * 60e3, minGood = 0.7, misses = 3, maxChange = 0.3, batch = 200 }) => job('collect', async () => {
  const t0 = Date.now(), todo = await sql(`select s.id, s.key, s.data from subject s left join checked c on c.subject_id=s.id and c.part=$2
    where s.listed and (c.last_try is null or c.last_try < $1::date) order by c.last_try nulls first, s.id`, [day, main]);
  const stats = { day, todo: todo.length, done: 0, good: 0, changed: 0, new: 0 }, total = todo.length;
  let buf = [], saving = Promise.resolve(), failed = null;
  const save = (out) => async () => {
    if (failed) return;
    const good = out.filter((r) => r.parts[main]?.status === 'ok').length;
    // Most looks failing at once is our problem, not theirs: store nothing and let the next run try again.
    if (good < out.length * minGood) throw new Error(`only ${good} of ${out.length} looks worked, e.g. ${out.find((r) => r.parts[main]?.status !== 'ok')?.parts[main]?.status}`);
    const [{ r }] = await sql('select ingest($1::date, $2::jsonb, $3) as r', [day, JSON.stringify(out), maxChange]);
    stats.done += out.length; stats.good += good; stats.changed += r.changed; stats.new += r.new;
  };
  const flush = () => { const out = buf; buf = []; saving = saving.then(save(out)).catch((e) => { failed ||= e; }); };
  const worker = async () => { while (todo.length && !failed && Date.now() - t0 < budgetMs) {
    const s = todo.shift(), parts = await one(s).catch((e) => ({ [main]: { status: e.name === 'TimeoutError' ? 'timeout' : String(e.message).slice(0, 80) } }));
    buf.push({ id: s.id, parts }); // not in one expression with the await: buf may be a new array by then
    if (buf.length >= batch) flush();
  } };
  await Promise.all(Array.from({ length: parallel }, worker));
  if (buf.length) flush();
  await saving; if (failed) throw failed;
  if (stats.done < total) return { ok: false, note: `${total - stats.done} left for the next run`, ...stats };
  const [{ f }] = await sql('select finalize($1::date, $2) as f', [day, misses]);
  return { ...stats, ...f };
});

/** For looks made elsewhere, e.g. in the GitHub workflow, which may ask GitHub's API far more often than a function can.
 *  body: {day, subjects: [{key, data}], rows: [{key, parts}], last: true}. Send up to 500 rows per call, `last` with the final one. */
export const looks = ({ main = 'main', minGood = 0.7, misses = 3, maxChange = 0.3, keep = 0.9 } = {}) => async (req) => job('looks', async () => {
  const b = await req.json(), stats = { day: b.day };
  if (b.subjects) Object.assign(stats, await setSubjects(b.subjects, { keep }));
  if (b.rows?.length) {
    const good = b.rows.filter((r) => r.parts[main]?.status === 'ok').length; if (good < b.rows.length * minGood) throw new Error(`only ${good} of ${b.rows.length} looks worked`);
    const ids = new Map((await sql('select id, key from subject')).map((r) => [r.key, r.id])), rows = b.rows.filter((r) => ids.has(r.key)).map((r) => ({ id: ids.get(r.key), parts: r.parts }));
    Object.assign(stats, { done: rows.length, good }, (await sql('select ingest($1::date, $2::jsonb, $3) as r', [b.day, JSON.stringify(rows), maxChange]))[0].r);
  }
  if (b.last) Object.assign(stats, (await sql('select finalize($1::date, $2) as f', [b.day, misses]))[0].f);
  return stats;
});

/** What the site build needs, in one compact answer. */
export async function snapshot() {
  const [r] = await sql(`select json_build_object('day', (select max(last_ok) from checked), 'since', (select min(first_ok) from checked),
    'subjects', (select coalesce(json_agg(json_build_array(id,key,data,listed) order by id),'[]') from subject),
    'facts', (select coalesce(json_agg(json_build_array(subject_id,kind,item,value,first_seen,baseline,ended_on) order by subject_id,kind,item,first_seen),'[]') from fact),
    'events', (select coalesce(json_agg(json_build_array(day,subject_id,kind,item,old,new) order by day desc, id desc),'[]') from event),
    'checked', (select coalesce(json_agg(json_build_array(subject_id,part,first_ok,last_ok,last_status)),'[]') from checked),
    'runs', (select coalesce(json_agg(json_build_object('job',job,'at',started_at,'ok',ok,'stats',stats,'note',note)),'[]') from (select * from run order by id desc limit 14) r),
    'db_bytes', pg_database_size(current_database())) as x`);
  return r.x;
}
export const today = () => new Date().toISOString().slice(0, 10);

/** Polite fetch for collectors: JSON or text, retries on 429 and 5xx, honours Retry-After. */
export async function get(url, { json = true, tries = 4, timeout = 30000, ok404 = false, ...init } = {}) {
  for (let i = 0; ; i++) {
    const r = await fetch(url, { ...init, headers: { 'user-agent': process.env.BOT_UA || 'open-data-site/1.0', ...init.headers }, signal: AbortSignal.timeout(timeout) }).catch((e) => ({ status: e.name }));
    if (r.ok) return json ? r.json() : r.text();
    if (r.status === 404 && ok404) return null;
    if (i >= tries - 1 || (typeof r.status === 'number' && r.status < 500 && r.status !== 429)) throw new Error(`${new URL(url).hostname}: ${r.status}`);
    await new Promise((s) => setTimeout(s, Math.min(60000, Number(r.headers?.get('retry-after')) * 1000 || 2000 * 3 ** i)));
  }
}
