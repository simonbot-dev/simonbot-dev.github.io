// Neon answers SQL over HTTPS, so a function needs no driver. A plain Postgres (tests) goes through PG_MODULE=pg.
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let pool;
export async function sql(query, params = []) {
  const cs = process.env.DATABASE_URL, host = new URL(cs).hostname;
  if (!/\.neon\.tech$/.test(host)) {
    pool ||= new (await import(process.env.PG_MODULE)).default.Pool({ connectionString: cs });
    return (await pool.query(query, params)).rows;
  }
  for (let i = 0; ; i++) {
    try {
      const r = await fetch(`https://${host.replace(/^[^.]+\./, 'api.')}/sql`, {
        method: 'POST', headers: { 'Neon-Connection-String': cs, 'Content-Type': 'application/json' },
        body: JSON.stringify({ query, params }), signal: AbortSignal.timeout(60000),
      });
      const j = await r.json();
      if (r.ok) return j.rows;
      const e = new Error(`sql ${r.status}: ${j.message}`); e.final = r.status === 400; throw e;
    } catch (e) { if (e.final || i >= 3) throw e; await sleep(1500 * 2 ** i); }
  }
}
/** Runs a schema file. Write it so that running it again is harmless. */
export const migrate = (schema) => sql(`do $migrate$ begin\n${schema}\nend $migrate$`);
export const close = () => pool?.end();
