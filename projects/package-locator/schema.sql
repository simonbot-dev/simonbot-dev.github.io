-- One row per package name with the releases that have it. Only changes are written down as events.
create table if not exists name_now (name text primary key, codes text not null);
create table if not exists watched (code text primary key, since date not null, n int not null, last_day date not null);
create table if not exists name_event (day date not null, code text not null, name text not null, here boolean not null, primary key (day, code, name));
create table if not exists kept (kind text not null, key text not null, data jsonb, first_day date not null, last_day date not null, primary key (kind, key));
-- p_releases: {"noble": 76745}; p_groups: {"noble resolute": "bash curl ..."}. Same day twice is harmless. A release whose list shrank by more
-- than a tenth over night is refused: that is a broken list, not news. A release seen for the first time gives no events.
create or replace function take_names(p_day date, p_releases jsonb, p_groups jsonb) returns jsonb language plpgsql as $$
declare bad text; n_in int; n_out int;
begin
  select string_agg(w.code, ', ') into bad from watched w where p_releases ? w.code and (p_releases->>w.code)::int < w.n * 0.9;
  if bad is not null then raise exception 'list much shorter than last time: %', bad; end if;
  create temp table if not exists t_now (name text primary key, codes text) on commit drop; truncate t_now;
  insert into t_now select n, g.key from jsonb_each_text(p_groups) g cross join lateral unnest(string_to_array(g.value, ' ')) n;
  if (select count(*) from t_now) < 20000 then raise exception 'too few names'; end if;
  -- only releases watched before and delivered today can have news
  create temp table if not exists t_code (code text primary key) on commit drop; truncate t_code;
  insert into t_code select code from watched where p_releases ? code and last_day < p_day;
  with was as (select o.name, c.code from name_now o cross join lateral unnest(string_to_array(o.codes, ' ')) c(code) join t_code using (code)),
       isn as (select o.name, c.code from t_now o cross join lateral unnest(string_to_array(o.codes, ' ')) c(code) join t_code using (code)),
       a as (insert into name_event select p_day, code, name, true from (select * from isn except select * from was) x on conflict do nothing returning 1),
       b as (insert into name_event select p_day, code, name, false from (select * from was except select * from isn) x on conflict do nothing returning 1)
  select (select count(*) from a), (select count(*) from b) into n_in, n_out;
  insert into name_now select name, codes from t_now on conflict (name) do update set codes=excluded.codes where name_now.codes <> excluded.codes;
  delete from name_now o where not exists (select 1 from t_now t where t.name=o.name);
  insert into watched select key, p_day, value::int, p_day from jsonb_each_text(p_releases) on conflict (code) do update set n=excluded.n, last_day=excluded.last_day;
  return jsonb_build_object('in', n_in, 'out', n_out, 'names', (select count(*) from t_now));
end $$;
