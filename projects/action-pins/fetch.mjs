// The night's look, made in the GitHub workflow. Everything the build needs lands in data/, so that a source that is down only means older data.
import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'node:fs';
import { usage as asked } from './lib/github.mjs';
import { sample, popular, tally } from './lib/sample.mjs';
import { look } from './lib/actions.mjs';
import { advisories } from './lib/advisories.mjs';
import { lookImages, labels } from './lib/images.mjs';
import { neon } from '../../kit/neon.mjs';
const SAMPLE = Number(process.env.SAMPLE || 6000), MIN = 4, WEEK = 6;
const dir = new URL('./data/', import.meta.url).pathname, day = new Date().toISOString().slice(0, 10); mkdirSync(dir, { recursive: true });
const load = (n) => (existsSync(`${dir}${n}.json`) ? JSON.parse(readFileSync(`${dir}${n}.json`, 'utf8')) : null);
/** One entry per line, so that git stores only what changed. */
const save = (n, o, key) => writeFileSync(`${dir}${n}.json`, key ? `${JSON.stringify({ ...o, [key]: 0 }).slice(0, -1)},"${key}":{\n${Object.entries(o[key]).sort(([a], [b]) => (a < b ? -1 : 1)).map(([k, v]) => `${JSON.stringify(k)}:${JSON.stringify(v)}`).join(',\n')}\n}}\n`.replace(`"${key}":0,`, '') : `${JSON.stringify(o)}\n`);
const step = async (name, fn) => { const t = Date.now(); try { const r = await fn(); console.log(`${name}: ${Math.round((Date.now() - t) / 1000)} s`, r ?? ''); return true; } catch (e) { console.log(`::warning::${name}: ${e.message}`); return false; } };
let bad = 0;

const oldUsage = load('usage'), old = load('actions'); let raw = null;
if (!oldUsage || (Date.parse(day) - Date.parse(oldUsage.day)) / 864e5 >= WEEK || process.env.RESAMPLE) await step('sample', async () => { raw = await sample(SAMPLE, day); return `${raw.withWorkflows} with workflows, ${raw.withLock} with a lockfile, ${raw.failed} without an answer`; });
await step('actions', async () => {
  const n = raw ? popular(raw.list) : null, keys = new Set(Object.keys(old?.actions || {}));
  if (n) for (const [k, c] of n) if (c >= MIN) keys.add(k);
  if (!keys.size) throw new Error('no list of actions yet');
  const refsSeen = {}; // what the look has to know about each action before the versions are counted
  if (raw) for (const l of raw.list) for (const u of l) { const x = refsSeen[u.name.toLowerCase()] ||= { paths: {}, r: new Map() }; x.paths[u.path] = (x.paths[u.path] || 0) + 1; if (!u.sha) x.r.set(u.ref, (x.r.get(u.ref) || 0) + 1); }
  const about = Object.fromEntries([...keys].map((k) => { const x = refsSeen[k], o = oldUsage?.actions[k]; return [k, x ? { paths: x.paths, refs: [...x.r].filter(([, c]) => c > 1).sort((a, b) => b[1] - a[1]).slice(0, 12).map(([r]) => r) } : { paths: o?.paths || {}, refs: Object.keys(o?.refs || {}).filter((r) => r[0] !== '=').slice(0, 12) }]; }));
  const { out, stats, tagsOf } = await look([...keys].sort(), about, old?.actions || {}, day);
  if (Object.keys(out).length < keys.size * 0.9 || stats.failed > keys.size * 0.1) throw new Error(`only ${Object.keys(out).length} of ${keys.size} could be read, ${stats.failed} failed`);
  // an old name leads to the same repository as the new one: one page, two names
  const alias = {}; for (const [k, a] of Object.entries(out)) { const real = a.name.toLowerCase(); if (real !== k) { alias[k] = real; if (!out[real]) out[real] = { ...a }; delete out[k]; } }
  for (const [k, real] of Object.entries({ ...(old?.alias || {}), ...alias })) if (out[real] && !out[k]) (out[real].was ||= []).includes(k) || out[real].was.push(k);
  save('actions', { day, alias: { ...(old?.alias || {}), ...alias }, actions: out }, 'actions');
  if (raw) { const back = Object.fromEntries(Object.entries(alias).map(([a, b]) => [b, a])), all = { ...(old?.alias || {}), ...alias }; save('usage', tally(raw, Object.keys(out), (k) => tagsOf.get(k) || tagsOf.get(back[k]), (k) => all[k] || k, (k, v) => out[k]?.tags.find((t) => t[0] === v)?.[3]), 'actions'); }
  return JSON.stringify({ ...stats, renamed: Object.keys(alias).length, points: asked.left });
}) || bad++;
await step('advisories', async () => { const l = await advisories(), o = load('advisories'); if (l.length < Math.max(10, (o?.list.length || 0) * 0.8)) throw new Error(`only ${l.length}`); save('advisories', { day, list: l }); return `${l.length}`; }) || bad++;
await step('images', async () => { const o = load('images'), im = await lookImages(o?.images, day); save('images', { day, labels: labels(im, o?.labels || [], day), images: im }, 'images'); return `${Object.keys(im).length} images`; }) || bad++;

// The diary on Neon remembers for good which commit every tag pointed to and when that changed.
const now = load('actions');
if (now?.day === day && process.env.ACTIONS_ID_TOKEN_REQUEST_URL) await step('diary', async () => {
  const call = await neon('action-pins'), rows = Object.entries(now.actions).map(([key, a]) => ({ key, parts: { main: a.day === day && !a.gone ? { status: 'ok', facts: [...a.tags.map((t) => ['tag', t[0], t[1]]), ['latest', '', a.latest || ''], ['archived', '', a.archived ? 'yes' : 'no'], ['using', '', a.detail?.using || '']] } : { status: a.gone ? 'gone' : 'no answer' } } }));
  const post = (b) => call('/looks', { method: 'POST', body: JSON.stringify(b) }).then((r) => r.json()), subjects = rows.map((r) => ({ key: r.key })), said = [];
  for (let i = 0; i < rows.length; i += 200) said.push(await post({ day, ...(i ? {} : { subjects }), rows: rows.slice(i, i + 200), last: i + 200 >= rows.length }));
  const no = said.find((x) => !x.ok); if (no) throw new Error(no.note);
  return JSON.stringify({ rows: rows.length, new: said.reduce((n, x) => n + (x.stats.new || 0), 0), changed: said.reduce((n, x) => n + (x.stats.changed || 0), 0), last: said.at(-1).stats });
}) || bad++;
console.log(JSON.stringify(asked)); process.exit(bad ? 1 : 0);
