-- A diary of facts about things we look at again and again. Idempotent: safe to run again.
-- subject = the thing (a repository, a journal, a city). fact = kind + item + value, e.g. ('tag','v7','3d3c42e') or ('fee','','2690 EUR').
create table if not exists subject (
  id int generated always as identity primary key,
  key text not null unique,
  data jsonb not null default '{}',
  listed boolean not null default true,
  added_on date not null default current_date
);
create table if not exists fact (
  subject_id int not null references subject(id),
  part text not null,                 -- which look found it; a failed look changes nothing
  kind text not null,
  item text not null default '',
  value text not null default '',
  first_seen date not null,
  last_seen date not null,
  baseline boolean not null,          -- already there when we first looked: no claim about the start date
  misses smallint not null default 0, -- good looks in a row without it
  miss_since date,
  ended_on date,
  primary key (subject_id, kind, item, first_seen)
);
create unique index if not exists fact_active on fact (subject_id, kind, item) where ended_on is null;
create table if not exists event (
  id bigint generated always as identity primary key,
  day date not null,
  subject_id int not null references subject(id),
  kind text not null,
  item text not null default '',
  old text,                           -- null: it appeared
  new text,                           -- null: it went away
  unique (day, subject_id, kind, item)
);
create table if not exists checked (
  subject_id int not null references subject(id),
  part text not null,
  first_ok date, last_ok date, last_try date, last_status text,
  primary key (subject_id, part)
);
create table if not exists run (
  id bigint generated always as identity primary key,
  job text not null, started_at timestamptz not null default now(), finished_at timestamptz, ok boolean, stats jsonb, note text
);

-- rows: [{"id":1,"parts":{"tags":{"status":"ok","facts":[["tag","v7","3d3c42e"],["latest","","v7.0.1"]]}}}]
-- Only status "ok" changes facts. Calling it twice for the same day is harmless.
-- Refuses the whole batch when too many known values would change at once: that is far more likely our mistake than news.
create or replace function ingest(p_day date, p_rows jsonb, p_max_change numeric default 0.3) returns jsonb language plpgsql as $$
declare n_active int; n_changed int; n_new int;
begin
  create temp table if not exists t_chk (sid int, part text, status text, fresh boolean, first boolean) on commit drop;
  create temp table if not exists t_f (sid int, part text, kind text, item text, value text) on commit drop;
  truncate t_chk; truncate t_f;
  insert into t_chk select (r->>'id')::int, p.key, p.value->>'status', coalesce(c.last_ok < p_day, true), c.first_ok is null
  from jsonb_array_elements(p_rows) r cross join lateral jsonb_each(r->'parts') p
  left join checked c on c.subject_id = (r->>'id')::int and c.part = p.key;
  insert into t_f select distinct on (1,3,4) (r->>'id')::int, p.key, f->>0, coalesce(f->>1,''), coalesce(f->>2,'')
  from jsonb_array_elements(p_rows) r cross join lateral jsonb_each(r->'parts') p cross join lateral jsonb_array_elements(coalesce(p.value->'facts','[]')) f
  where p.value->>'status' = 'ok';

  select count(*), count(*) filter (where f.value <> t.value) into n_active, n_changed
  from fact f join t_f t on t.sid=f.subject_id and t.kind=f.kind and t.item=f.item where f.ended_on is null;
  if n_changed > greatest(10, p_max_change * n_active) then raise exception '% of % known values changed at once, nothing stored', n_changed, n_active; end if;

  -- same value: seen again
  update fact f set last_seen=p_day, misses=0, miss_since=null from t_f t
  where t.sid=f.subject_id and t.kind=f.kind and t.item=f.item and t.value=f.value and f.ended_on is null;
  -- new value: close the old row, open a new one, write it down
  insert into event(day, subject_id, kind, item, old, new)
  select p_day, f.subject_id, f.kind, f.item, f.value, t.value from fact f join t_f t on t.sid=f.subject_id and t.kind=f.kind and t.item=f.item
  where f.ended_on is null and f.value <> t.value and f.first_seen < p_day on conflict (day, subject_id, kind, item) do update set new=excluded.new;
  update event e set new=t.value from fact f join t_f t on t.sid=f.subject_id and t.kind=f.kind and t.item=f.item
  where f.ended_on is null and f.value <> t.value and f.first_seen=p_day and e.day=p_day and e.subject_id=f.subject_id and e.kind=f.kind and e.item=f.item;
  delete from event where day=p_day and old=new; -- there and back on one day
  update fact f set value=t.value from t_f t -- changed twice on one day: keep one row
  where t.sid=f.subject_id and t.kind=f.kind and t.item=f.item and t.value<>f.value and f.ended_on is null and f.first_seen=p_day;
  update fact f set ended_on=p_day from t_f t
  where t.sid=f.subject_id and t.kind=f.kind and t.item=f.item and t.value<>f.value and f.ended_on is null;
  insert into fact(subject_id, part, kind, item, value, first_seen, last_seen, baseline)
  select t.sid, t.part, t.kind, t.item, t.value, p_day, p_day, false from t_f t
  where exists (select 1 from fact f where f.subject_id=t.sid and f.kind=t.kind and f.item=t.item and f.ended_on=p_day and f.last_seen<=p_day)
    and not exists (select 1 from fact f where f.subject_id=t.sid and f.kind=t.kind and f.item=t.item and f.ended_on is null)
  on conflict (subject_id, kind, item, first_seen) do update set value=excluded.value, last_seen=excluded.last_seen, ended_on=null, misses=0, miss_since=null;
  -- first sighting. Baseline when it is our first good look at this part, or when this kind is new to the whole diary (new rule, not news).
  with ins as (
    insert into fact(subject_id, part, kind, item, value, first_seen, last_seen, baseline)
    select t.sid, t.part, t.kind, t.item, t.value, p_day, p_day, c.first or not exists (select 1 from fact o where o.kind=t.kind and o.first_seen < p_day)
    from t_f t join t_chk c on c.sid=t.sid and c.part=t.part
    where not exists (select 1 from fact f where f.subject_id=t.sid and f.kind=t.kind and f.item=t.item and f.ended_on is null)
    on conflict (subject_id, kind, item, first_seen) do update set value=excluded.value, last_seen=excluded.last_seen, ended_on=null, misses=0, miss_since=null
    returning subject_id, kind, item, value, baseline)
  insert into event(day, subject_id, kind, item, new) select p_day, subject_id, kind, item, value from ins where not baseline on conflict do nothing;
  get diagnostics n_new = row_count;

  update fact f set misses=f.misses+1, miss_since=coalesce(f.miss_since, p_day) from t_chk c
  where c.sid=f.subject_id and c.part=f.part and c.status='ok' and c.fresh and f.ended_on is null and f.last_seen < p_day
    and not exists (select 1 from t_f t where t.sid=f.subject_id and t.kind=f.kind and t.item=f.item);
  insert into checked(subject_id, part, first_ok, last_ok, last_try, last_status)
  select sid, part, case when status='ok' then p_day end, case when status='ok' then p_day end, p_day, status from t_chk
  on conflict (subject_id, part) do update set first_ok=coalesce(checked.first_ok, excluded.first_ok), last_ok=coalesce(excluded.last_ok, checked.last_ok), last_try=excluded.last_try, last_status=excluded.last_status;
  return jsonb_build_object('changed', n_changed, 'new', n_new);
end $$;

-- Ends facts missing in p_misses good looks in a row. If too many of one kind would end at once, they are held instead.
create or replace function finalize(p_day date, p_misses int default 3, p_share numeric default 0.1) returns jsonb language plpgsql as $$
declare held jsonb; ended int;
begin
  create temp table if not exists t_end (subject_id int, kind text, item text, first_seen date, miss_since date, value text) on commit drop;
  truncate t_end;
  insert into t_end select subject_id, kind, item, first_seen, miss_since, value from fact where ended_on is null and misses >= p_misses;
  select coalesce(jsonb_agg(jsonb_build_object('kind',kind,'n',n)),'[]') into held from (select e.kind, count(*) n from t_end e group by 1
    having count(*) > greatest(5, p_share * (select count(*) from fact f where f.kind=e.kind and f.ended_on is null))) h;
  delete from t_end e using jsonb_array_elements(held) h where e.kind = h->>'kind';
  update fact f set ended_on=e.miss_since from t_end e where f.subject_id=e.subject_id and f.kind=e.kind and f.item=e.item and f.first_seen=e.first_seen;
  get diagnostics ended = row_count;
  insert into event(day, subject_id, kind, item, old) select miss_since, subject_id, kind, item, value from t_end on conflict do nothing;
  return jsonb_build_object('ended', ended, 'held', held);
end $$;
