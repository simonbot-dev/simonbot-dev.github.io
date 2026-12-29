// Once a week: today's journal list (DOAJ), the newest release of payments (OpenAPC) and euro rates (ECB). List prices go into the diary on Neon,
// everything the build needs into dist/journal-fees/in.json, written last: if one source fails, nothing is built and the old site stays.
import { mkdirSync, writeFileSync, readFileSync, existsSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { get, today } from '../../kit/collect.mjs';
import { neon } from '../../kit/neon.mjs';
import { doaj, openapc, ecb } from './lib.mjs';
const here = new URL('./', import.meta.url).pathname, meta = existsSync(`${here}data/meta.json`) ? JSON.parse(readFileSync(`${here}data/meta.json`, 'utf8')) : null;
if (process.env.GITHUB_EVENT_NAME === 'schedule' && meta && Date.now() - Date.parse(meta.checked) < 4 * 864e5) { console.log(`looked on ${meta.checked}, this run is only the second chance`); process.exit(); }

const ua = { headers: { 'user-agent': 'journal-fees/1.0 (open data site)' }, signal: AbortSignal.timeout(180000) };
async function list() {
  const r = await fetch('https://doaj.org/csv', ua); if (!r.ok) throw new Error(`doaj.org: ${r.status}`);
  const name = r.url.match(/_(20\d\d)(\d\d)(\d\d)_/), last = Date.parse(r.headers.get('last-modified')); // the file can be weeks old; its own date counts, not today's
  const day = name ? name.slice(1).join('-') : new Date(last).toISOString().slice(0, 10), journals = doaj(await r.text());
  if (journals.length < 20000 || day > today()) throw new Error(`doaj.org: ${journals.length} journals of ${day}`);
  return { day, journals };
}
async function payments(journals) {
  const rel = await get('https://api.github.com/repos/OpenAPC/openapc-de/releases/latest', process.env.GH_TOKEN ? { headers: { authorization: `Bearer ${process.env.GH_TOKEN}` } } : {});
  if (!/^[\w.-]+$/.test(rel.tag_name)) throw new Error('openapc: strange release name');
  const text = await get(`https://raw.githubusercontent.com/OpenAPC/openapc-de/${rel.tag_name}/data/apc_de.csv`, { json: false, timeout: 180000 }), by = new Map(journals.flatMap((j) => j.issn.map((i) => [i, j])));
  const p = openapc(text, (l) => [...new Set(l.flatMap((i) => by.get(i)?.subjects || []))]); if (p.payments < 250000) throw new Error(`openapc: only ${p.payments} payments`);
  return { release: rel.tag_name, released: rel.published_at.slice(0, 10), ...p };
}
const { day, journals } = await list(), [paid, money] = await Promise.all([payments(journals), get('https://www.ecb.europa.eu/stats/eurofxref/eurofxref-daily.xml', { json: false }).then(ecb)]);
if (!money.rates.USD || !money.rates.GBP) throw new Error('ecb: no rates');
console.log(JSON.stringify({ day, journals: journals.length, release: paid.release, released: paid.released, payments: paid.payments, rates: money.day }));

// The diary. Shuffled by ISSN, so that one big publisher's price round spreads over all batches and does not look like a mistake.
const mix = (j) => createHash('sha1').update(j.issn[0]).digest('hex'), order = [...journals].sort((a, b) => (mix(a) < mix(b) ? -1 : 1)), call = await neon('journal-fees');
const send = async (o) => { const r = await call('/looks', { method: 'POST', body: JSON.stringify({ day, ...o }) }), t = await r.text(); if (!r.ok || !JSON.parse(t).ok) throw new Error(`diary: ${r.status} ${t.slice(0, 300)}`); return JSON.parse(t).stats; };
await send({ subjects: order.map((j) => ({ key: j.issn[0], data: { issn: j.issn } })) });
let changed = 0; for (let i = 0; i < order.length; i += 500) changed += (await send({ rows: order.slice(i, i + 500).map((j) => ({ key: j.issn[0], parts: { main: { status: 'ok', facts: j.fee === '?' ? [] : [['fee', '', j.fee]] } } })), last: i + 500 >= order.length })).changed || 0;
console.log(`diary up to date, ${changed} fees changed since the last list`);

mkdirSync('dist/journal-fees', { recursive: true });
writeFileSync('dist/journal-fees/in.json', JSON.stringify({ day, checked: today(), journals, paid, money }));

// A question to our own access for assistants, only for the log.
const cfg = JSON.parse(readFileSync(`${here}site.json`, 'utf8'));
if (cfg.mcp) try { const r = await fetch(cfg.mcp, { method: 'POST', headers: { 'content-type': 'application/json', accept: 'application/json, text/event-stream' }, signal: AbortSignal.timeout(40000), body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name: 'journal_fee', arguments: { journal: '1932-6203' } } }) }), x = (await r.json()).result?.structuredContent?.journals?.[0]; console.log(x ? `assistants are told: ${x.journal}, ${x.list_price}, median paid ${x.median_paid_eur} EUR in ${x.paid_year}` : '::warning::access for assistants gave no answer'); } catch (e) { console.log(`::warning::access for assistants: ${e.name}`); }
