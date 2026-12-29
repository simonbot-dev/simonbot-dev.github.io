// Reads the public npm registry and keeps data/ up to date. Every night: the short document of each package, which npm's cache serves to every install;
// the full one, which has the dates, only where a version was added or the deprecation changed, plus a rolling thirtieth of the rest. Once a week: look for new packages
// and refresh the download figures. If the registry does not answer well, data/ stays as it was.
import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'node:fs';
import { get, short, each, address, requests, downloads, family } from './lib/registry.mjs';
import { extract, lineage, stable } from './lib/model.mjs';
import { PARTNERS, NODE, lts } from './lib/partners.mjs';
const here = new URL('./', import.meta.url).pathname, D = process.env.DATA || `${here}data/`, today = new Date().toISOString().slice(0, 10), dayNo = Math.floor(Date.now() / 864e5);
const read = (f, or) => (existsSync(D + f) ? JSON.parse(readFileSync(D + f, 'utf8')) : or), lines = (f) => (existsSync(D + f) ? readFileSync(D + f, 'utf8').split('\n').filter(Boolean) : []);
const MIN = 50000, WATCH = PARTNERS.flatMap((p) => p.names);
const hash = (s) => { let x = 7; for (const c of s) x = (x * 31 + c.charCodeAt(0)) >>> 0; return x; };
const round = (n) => { const k = 10 ** Math.max(0, String(Math.round(n)).length - 2); return Math.round(n / k) * k; }; // two digits are enough and keep the files calm
const asks = (m) => m && WATCH.some((w) => m.peerDependencies?.[w] || (['react', 'next', 'vue', 'svelte'].includes(w) && m.dependencies?.[w]));

const NAME = /^(@[a-z0-9~-][a-z0-9._~-]*\/)?[a-zA-Z0-9~-][a-zA-Z0-9._~-]*$/;
const state = read('state.json', { week: '', ask: [] }), pk = new Map(lines('packages.jsonl').map((l) => { const p = JSON.parse(l); return [p.n, p]; })), rest = new Set(lines('rest.txt'));
if (state.day === today && ['schedule', 'push'].includes(process.env.GITHUB_EVENT_NAME)) { console.log('already read today'); process.exit(); }
const step = (s) => console.log(`${new Date().toISOString().slice(11, 19)} ${s}, ${requests()} questions so far`);
const partners = read('partners.json', {}), size = pk.size;

// 1. The partners themselves: which majors exist, since when, and all their versions.
await each([...PARTNERS, NODE], async (p) => {
  const tags = await get(`-/package/${address(p.names[0])}/dist-tags`); if (!tags?.latest) return;
  const key = p.id === 'node' ? JSON.stringify(tags) : tags.latest; if (partners[p.id]?.key === key && hash(p.id) % 10 !== dayNo % 10) return;
  const doc = await get(address(p.names[0])); if (!doc?.versions) return;
  let maj = lineage(doc, p.from); if (p.id === 'node') maj = maj.filter((m) => lts(m.m)); if (!maj.length || maj.length < (partners[p.id]?.majors.length || 0)) return;
  partners[p.id] = { key, majors: maj };
}, 3);

step('partners read');

// 2. New packages and download figures, weekly.
const weekly = state.week && dayNo - Math.floor(Date.parse(state.week) / 864e5) < 7 && !process.env.WEEKLY ? null : new Map(), fresh = new Set();
if (weekly) {
  const words = readFileSync(`${here}lib/words.txt`, 'utf8').split(/\s+/).filter(Boolean);
  await each(words, async (k) => { for (let from = 0; from < 4000; from += 250) {
    const j = await get(`-/v1/search?text=keywords:${k}&size=250&from=${from}&popularity=1.0&quality=0.0&maintenance=0.0`), o = j?.objects || []; let good = 0;
    for (const x of o) { const w = x.downloads?.weekly || 0; if (w >= MIN * 0.6) good++; if (w && x.package?.name) weekly.set(x.package.name, w); }
    if (o.length < 250 || good < 8) break; } }, 3);
  step('searched');
  for (const [n, w] of weekly) if (w >= MIN && !pk.has(n) && (!rest.has(n) || hash(n) % 13 === Math.floor(dayNo / 7) % 13)) fresh.add(n); // a few of the old "no" are asked again each week
  for (const n of readFileSync(`${here}lib/also.txt`, 'utf8').split(/\s+/)) if (n && !pk.has(n) && !rest.has(n)) fresh.add(n);
}
const ask = new Set((state.ask || []).filter((n) => !pk.has(n) && !rest.has(n))); for (const n of [...ask].slice(0, 1000)) { fresh.add(n); ask.delete(n); } // what the followed packages install, a thousand a night
let failed = 0; const newestOf = (d) => d?.versions?.[d['dist-tags']?.latest];
await each([...fresh], async (n) => { let m; try { m = newestOf(await short(n)); } catch { failed++; ask.add(n); return; } if (asks(m) && NAME.test(n)) pk.set(n, { n }); else { rest.add(n); pk.delete(n); } });
if (fresh.size) step(`${fresh.size} candidates looked at`);
for (const p of pk.values()) if (typeof weekly?.get(p.n) === 'number') p.w = round(weekly.get(p.n));
const open = [...pk.values()].filter((p) => !p.w || (weekly && !weekly.has(p.n))), more = await downloads(open.map((p) => p.n).filter((n) => n[0] !== '@')); // packages the topic search did not return, and the new ones
await each([...new Set(open.filter((p) => p.n[0] === '@').map((p) => p.n.split('/')[0]))], async (x) => { for (const [n, w] of await family(x)) more.set(n, w); }, 2);
await each(open.filter((p) => !more.has(p.n) && !p.gone).slice(0, 150), async (p) => { const j = await get(`-/v1/search?text=${encodeURIComponent(p.n)}&size=5`).catch(() => null), w = j?.objects?.find((x) => x.package?.name === p.n)?.downloads?.weekly; if (typeof w === 'number') more.set(p.n, w); }, 2);
for (const p of open) if (more.has(p.n)) p.w = round(more.get(p.n));
step(`${open.filter((p) => more.has(p.n)).length} of ${open.length} download figures added`);

// 3. What changed since yesterday?
let looked = 0, changed = 0, lost = 0;
await each([...pk.keys()], async (n) => {
  const old = pk.get(n); let doc; looked++;
  try {
    if (old.v && !process.env.FULL) { const d = await short(n), m = newestOf(d); if (!d) { lost++; if (lost < 20) pk.delete(n); return; } // gone from npm
      if (m && m.version === old.v && !!m.deprecated === !!old.gone && stable(d) === old.count && hash(n) % 30 !== dayNo % 30) return; }
    doc = await get(address(n));
  } catch { failed++; if (!old.v) { pk.delete(n); ask.add(n); } return; } // the old answer stays for tonight
  const x = doc?.versions && extract(doc); if (!x) { if (!old.v) pk.delete(n); return; }
  for (const d of Object.keys(x.deps)) if (!pk.has(d) && !rest.has(d)) ask.add(d);
  if (old.w) x.w = old.w; if (JSON.stringify({ ...x, w: 0 }) !== JSON.stringify({ ...old, w: 0 })) changed++; pk.set(n, x);
});
if (failed > pk.size / 10) throw new Error(`${failed} questions were not answered`);
if (lost >= 20) throw new Error(`${lost} packages answer "not found", that can't be right`);

const list = [...pk.values()].filter((p) => p.v).sort((a, b) => (a.n < b.n ? -1 : 1));
if (list.length < size * 0.95 || Object.keys(partners).length < PARTNERS.length + 1) throw new Error('too little came back');
const known = new Set(list.map((p) => p.n)); for (const p of list) p.deps = Object.fromEntries(Object.entries(p.deps).filter(([d]) => known.has(d))); // only partners in the same boat matter
mkdirSync(D, { recursive: true });
writeFileSync(`${D}packages.jsonl`, list.map((p) => JSON.stringify(p)).join('\n') + '\n');
writeFileSync(`${D}rest.txt`, [...rest].sort().join('\n') + '\n');
writeFileSync(`${D}partners.json`, `{\n${Object.keys(partners).sort().map((k) => `${JSON.stringify(k)}:${JSON.stringify(partners[k])}`).join(',\n')}\n}\n`);
writeFileSync(`${D}state.json`, JSON.stringify({ day: today, week: weekly ? today : state.week, ask: [...ask].filter((d) => NAME.test(d)).sort().slice(0, 5000) }) + '\n');
console.log(`${looked} packages looked at, ${failed} without an answer, ${changed} changed, ${list.length - size} more than before, ${requests()} questions to the registry`);
