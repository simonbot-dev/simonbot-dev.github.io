// Done once, on 29 December 2026: a second opinion on years of publication. Wikipedia files its articles under "1967 novels", "1952 plays" and so on, and thousands of people look after that. Wikidata sometimes holds the year in which the writing began.
// Asked at DBpedia, which holds a copy of those categories, because Wikipedia itself turns away the shared machines at GitHub. Usage: node second.mjs <out.json>. What came out is in ../years.json.
import { readFileSync, writeFileSync } from 'node:fs';
import { UA, chunks, sleep } from '../wikidata.mjs';
const KIND = /\b(novels?|novellas|books|plays|stories|story collections|songs|compositions|operas|operettas|ballets|poems|poetry|essays|musicals|speeches|works|pamphlets|comics|memoirs|literature|fiction|documents|cantatas|symphonies)\b/, NOT = /^\d{4} (births|deaths|in |films|albums|controvers|disestab|estab)|adapt|films|television|revival|based on|introduc|debuts/;
/** Years named in categories such as "1967 Russian novels", earliest first. */
export const yearsIn = (cats) => [...new Set(cats.map((c) => c.replace(/^.*Category:/, '').replace(/_/g, ' ')).filter((c) => /^\d{4} /.test(c) && KIND.test(c) && !NOT.test(c)).map((c) => Number(c.slice(0, 4))))].sort((a, b) => a - b);
/** Wikidata's year and Wikipedia's years: a later one wins always, because a date that is too early would be the worse mistake. An earlier one wins only for prose: plays and music are filed by first performance or composition. */
export const settle = (year, seen, stage) => (!seen.length || seen.includes(year) ? year : seen[0] > year ? seen[0] : !stage && seen.at(-1) < year ? seen.at(-1) : year);
if (import.meta.url === `file://${process.argv[1]}`) {
  const d = JSON.parse(readFileSync(new URL('../data/authors.json', import.meta.url), 'utf8')), ids = [...new Set(d.people.flatMap((p) => p[14].filter((w) => !w[5]).map((w) => w[0])))], cats = {};
  for (const [i, c] of chunks(ids, 60).entries()) {
    const query = `SELECT ?w ?c WHERE { VALUES ?w { ${c.map((x) => `<http://www.wikidata.org/entity/${x}>`).join(' ')} } ?s <http://www.w3.org/2002/07/owl#sameAs> ?w. ?s <http://purl.org/dc/terms/subject> ?c }`;
    for (let n = 1; ; n++) {
      let why; try { const r = await fetch('https://dbpedia.org/sparql', { method: 'POST', headers: { 'user-agent': UA, accept: 'application/sparql-results+json', 'content-type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ query }), signal: AbortSignal.timeout(60000) }); why = r.status; if (r.ok) { for (const b of (await r.json()).results.bindings) (cats[b.w.value.split('/').at(-1)] ||= []).push(b.c.value); break; } why += ` ${(await r.text()).slice(0, 200)}`; } catch (e) { why = e.message; }
      console.log(i, 'try', n, why); if (n >= 4) throw new Error('DBpedia does not answer'); await sleep(n * 5000);
    }
    await sleep(300);
  }
  const out = Object.fromEntries(Object.entries(cats).map(([w, c]) => [w, yearsIn(c)]).filter(([, y]) => y.length)); writeFileSync(process.argv[2], JSON.stringify(out)); console.log(ids.length, 'works', Object.keys(cats).length, 'found', Object.keys(out).length, 'with a year');
}
