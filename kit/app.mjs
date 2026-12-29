// The routes of a site's private function. boot.mjs has already checked who is calling.
import { createHash } from 'node:crypto';
import { sql, migrate } from './db.mjs';
import ledger from './ledger.sql';
import { snapshot } from './collect.mjs';

/** jobs: {path name: async (req) => result}, called by Neon's schedule or by `node kit/neon.mjs <slug> call /name`. */
export const app = ({ jobs, exportData = snapshot, schema = '' }) => {
  const sha = createHash('sha256').update(ledger + schema).digest('hex'); let ready;
  const setup = async () => { // the tables follow the code, once per version
    await sql('create table if not exists schema_version (sha text primary key, at timestamptz not null default now())');
    if ((await sql('select 1 from schema_version where sha=$1', [sha])).length) return;
    await migrate(ledger); if (schema) await migrate(schema);
    await sql('insert into schema_version(sha) values ($1) on conflict do nothing', [sha]);
  };
  return { async fetch(req) {
    await (ready ||= setup().catch((e) => { ready = null; throw e; }));
    const name = new URL(req.url).pathname.slice(1);
    if (req.method === 'GET' && name === 'export') return Response.json(await exportData());
    if (req.method === 'POST' && Object.hasOwn(jobs, name)) return Response.json((await jobs[name](req)) ?? {});
    return new Response('Not found', { status: 404 });
  } };
};
