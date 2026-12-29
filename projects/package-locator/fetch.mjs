// The nightly look, runs in the workflow: reads all lists, writes the diary on Neon, leaves dist/package-locator/model.json for the build.
// If a list, Homebrew or Neon does not answer, it stops before anything is written and yesterday's site stays.
import { mkdirSync, writeFileSync, readFileSync, existsSync } from 'node:fs';
import { gzipSync, gunzipSync } from 'node:zlib';
import { neon } from '../../kit/neon.mjs';
import { findReleases, load, freeze, readHistory, writeHistory } from './lists.mjs';
import { bytes, lookAll, REPOS } from './repos.mjs';
import { brew } from './brew.mjs';
import { build, FAMOUS } from './model.mjs';
import { removals, deleted, relations, remember } from './why.mjs';
import { compact } from './shape.mjs';

const today = new Date().toISOString().slice(0, 10), data = new URL('./data', import.meta.url).pathname, out = 'dist/package-locator', t0 = Date.now();
const log = (...a) => console.log(`${((Date.now() - t0) / 1000).toFixed(0)}s`, ...a), json = async (u) => { const b = await bytes(u, { timeout: 180000 }); if (!b) throw new Error(`${u}: nothing there`); return JSON.parse(b.toString()); };
mkdirSync(out, { recursive: true });

const rels = await findReleases(today, data), hist = `${data}/history.tsv.gz`, history = existsSync(hist) ? readHistory(hist) : { codes: [], names: new Map() };
const open = rels.filter((r) => !history.codes.includes(r.code)), lists = {}, todo = [...open];
await Promise.all(Array.from({ length: 4 }, async () => { for (let r; (r = todo.shift());) { const l = await load(r); if (l) { lists[r.code] = l; log(r.code, l.map.size, l.date); } else log(r.code, 'has no lists yet'); } }));
// A release that has reached its end moves into the small history file and is not read again.
const pastFile = `${data}/past.json.gz`, past = existsSync(pastFile) ? JSON.parse(gunzipSync(readFileSync(pastFile)).toString()) : {}, ended = open.filter((r) => r.eol && r.eol < today && lists[r.code]);
for (const r of ended) { freeze(history, r, lists[r.code].map); remember(past, r.code, relations(lists[r.code], history.names), history.names.keys()); delete lists[r.code]; }
if (ended.length) { writeHistory(hist, history); writeFileSync(pastFile, gzipSync(JSON.stringify(past), { level: 9 })); log('ended:', ended.map((r) => r.code).join(' ')); }
if (rels.filter((r) => r.os === 'ubuntu' && lists[r.code] && !r.dev).length < 2 || !lists.sid) throw new Error('not enough releases to say anything');

// How common a package is: Debian's survey, refreshed once a month.
const popFile = `${data}/popcon.tsv.gz`; let pop = null; if (existsSync(popFile)) { const [d, ...l] = gunzipSync(readFileSync(popFile)).toString().trimEnd().split('\n'); if ((Date.parse(today) - Date.parse(d)) / 864e5 < 30) pop = { day: d, of: new Map(l.map((x) => { const [n, c] = x.split('\t'); return [n, Number(c)]; })) }; }
if (!pop) { const t = (await bytes('https://popcon.debian.org/by_inst', { timeout: 240000 })).toString(), of = new Map(); for (const l of t.split('\n')) { const m = l.match(/^\d+\s+([a-z0-9][a-z0-9+.-]+)\s+(\d+)\s/); if (m && Number(m[2]) >= 100) of.set(m[1], Number(m[2])); }
  if (of.size < 20000) throw new Error('Debian survey too short'); pop = { day: today, of }; writeFileSync(popFile, gzipSync([today, ...[...of].map((x) => x.join('\t'))].join('\n') + '\n', { level: 9 })); log('survey', of.size); }

const [looked, formulae, casks, anF, anC] = await Promise.all([lookAll(rels.filter((r) => lists[r.code] || (r.os === 'ubuntu' && r.lts && r.eol > '2024')), bytes), json('https://formulae.brew.sh/api/formula.json'), json('https://formulae.brew.sh/api/cask.json'), json('https://formulae.brew.sh/api/analytics/install/365d.json'), json('https://formulae.brew.sh/api/analytics/cask-install/365d.json')]);
if (formulae.length < 5000 || casks.length < 4000) throw new Error('Homebrew list too short');
const gone = brew(formulae, casks, anF, anC); log('repositories', looked.length, 'Homebrew', gone.length);
for (const r of looked) { const e = Object.entries(r.at).filter(([, x]) => x?.error); if (e.length) console.log('  no answer:', r.id, e.map(([k, x]) => `${k} ${x.error}`).join('; ').slice(0, 200)); if (!Object.values(r.at).some((x) => x && !x.error && x.n)) console.log(`  ::notice::${r.id} serves nothing at all`); }

const m = build({ rels, lists, history, pop: pop.of, past }); log('pages', m.pages.length);

// Neon: the diary
const call = await neon('package-locator'), post = async (p, b) => { const r = await (await call(p, { method: 'POST', body: JSON.stringify(b) })).json(); if (r.ok === false) throw new Error(`${p}: ${r.note}`); return r; };
const groups = new Map(); { const by = new Map(); for (const c of m.live) for (const n of lists[c].map.keys()) by.set(n, by.has(n) ? `${by.get(n)} ${c}` : c); for (const [n, k] of by) (groups.get(k) || groups.set(k, []).get(k)).push(n); }
log('names', JSON.stringify(await post('/names', { day: today, releases: Object.fromEntries(m.live.map((c) => [c, lists[c].map.size])), groups: Object.fromEntries([...groups].map(([k, l]) => [k, l.join(' ')])) })));
const rows = looked.map((r) => ({ key: r.id, parts: { seen: { status: Object.values(r.at).some((x) => x && !x.error) ? 'ok' : 'no answer' }, ...Object.fromEntries(Object.entries(r.at).map(([k, x]) => [k, x?.error ? { status: x.error } : { status: 'ok', facts: x ? [['serves', k, !x.n ? 'empty' : Object.keys(x.main).length ? 'packages' : 'partial']] : [] }])) } }));
log('repositories', JSON.stringify(await post('/looks', { day: today, subjects: REPOS.map((r) => ({ key: r.id })), rows, last: true })));
await post('/keep', { day: today, kind: 'brew', rows: gone });

// Why did it go? Asked once per source and remembered.
const { reasons } = await (await call('/known', { method: 'POST' })).json(), want = new Map();
for (const p of m.pages) if (p.kind === 'gone' || p.kind === 'debgone') { for (const s of new Set([p.src, p.srcD, p.n])) if (s && (!reasons[s] || (Date.parse(today) - Date.parse(reasons[s])) / 864e5 > 120)) want.set(s, s !== p.n || p.src === p.n || p.srcD === p.n); }
if (want.size) {
  const deb = removals((await bytes('https://ftp-master.debian.org/removals-full.822', { timeout: 600000 })).toString(), new Set(want.keys())), l = [...want.keys()].slice(0, 700), found = []; let failed = 0;
  await Promise.all(Array.from({ length: 5 }, async () => { for (let s; (s = l.shift());) { try {
    let u = null; if (want.get(s) && Date.now() - t0 < 14 * 60e3) { const r = await json(`https://api.launchpad.net/devel/ubuntu/+archive/primary?ws.op=getPublishedSources&source_name=${encodeURIComponent(s)}&exact_match=true&status=Deleted&ws.size=150`); u = deleted(r.entries); }
    found.push({ key: s, data: { debian: deb.get(s) || null, ubuntu: u || [] } }); } catch { failed++; } } }));
  for (let i = 0; i < found.length; i += 400) await post('/keep', { day: today, kind: 'why', rows: found.slice(i, i + 400) });
  log('reasons', found.length, 'failed', failed);
}
writeFileSync(`${out}/model.json`, JSON.stringify(compact({ m, lists, rels, history, looked, today, popDay: pop.day, popTotal: Math.max(...pop.of.values()), famous: FAMOUS }))); log('done');
