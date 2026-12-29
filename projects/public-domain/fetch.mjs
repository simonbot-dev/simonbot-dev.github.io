// Once a month: asks Wikidata again about the people in data/pool.json (dates of death, names, works, co-authors) and rewrites data/authors.json.
// The list of people is fixed, so addresses never move. If anything fails or looks wrong, the file from last month stays and the site is built from that.
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { sparql, chunks, sleep } from './wikidata.mjs';
import { OCC, isAllied } from './people.mjs';
const here = new URL('./', import.meta.url).pathname, file = `${here}data/authors.json`, today = new Date().toISOString().slice(0, 10);
const YEARS = JSON.parse(readFileSync(`${here}years.json`, 'utf8')); // years of publication where Wikidata was wrong on 29 December 2026: {work: [year, why]}; null = leave the work out
const FORMAT = 2; // raise it when the questions change, then the next run asks everything again
const old = existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : null;

/** The year (and day) of death, from all statements: [{t, prec, rank}]. Preferred rank wins. Two different years of equal rank: no date at all. */
export function death(list) {
  const good = list.filter((x) => x.rank !== 'DeprecatedRank' && x.prec >= 9), pick = good.some((x) => x.rank === 'PreferredRank') ? good.filter((x) => x.rank === 'PreferredRank') : good;
  const years = [...new Set(pick.map((x) => x.t.slice(0, 4)))]; if (years.length !== 1) return { day: null, alt: [], why: years.length ? `years ${years}` : 'no year' };
  const best = pick.sort((a, b) => b.prec - a.prec)[0], days = new Set(pick.filter((x) => x.prec >= 11).map((x) => x.t.slice(0, 10)));
  const day = best.prec >= 11 && days.size === 1 ? best.t.slice(0, 10) : best.prec >= 10 && new Set(pick.map((x) => x.t.slice(0, 7))).size === 1 ? best.t.slice(0, 7) : best.t.slice(0, 4);
  return { day, alt: [...new Set(good.map((x) => Number(x.t.slice(0, 4))))].filter((y) => y !== Number(years[0])) };
}
// Officially "mort pour la France" in the Second World War, by name and year of death. Wikidata does not record it. Sources: Wikipedia "Mort pour la France", Livres Hebdo (November 2014).
// Bloch and Prévost are here to be careful: both were killed as members of the Résistance. Those of the First World War are free by now in any case.
const FRANCE = new Set(['Antoine de Saint-Exupéry 1944', 'Irène Némirovsky 1942', 'Max Jacob 1944', 'Robert Desnos 1945', 'Benjamin Fondane 1944', 'Maurice Halbwachs 1945', 'Georges Politzer 1942', 'Jacques Decour 1942', 'Jean Prévost 1944', 'Marc Bloch 1944', 'Jean Zay 1944', 'Jehan Alain 1940', 'Maurice Jaubert 1940', 'Benjamin Crémieux 1944', 'Paul Nizan 1940', 'Victor Basch 1944', 'Régis Messac 1945', 'Jean Desbordes 1944', 'Luc Dietrich 1944']);
/** What a thing is, by the English names of its types and literary forms at Wikidata. kind: t = found as author, m = as composer, a = as artist. */
const NOT = /film|television|\btv\b|edition|\bseries\b|heptalogy|trilogy|tetralogy|character|album|video game|episode|periodical|magazine|newspaper|scholarly|\barticle\b|webtoon|radio program|podcast|human|manuscript|painting|sculpture|disambiguation|website|dictionary|encyclopedia|award|organi[sz]ation|theorem|equation|concept|franchise|universe|slogan|quotation/i;
const STAGE = /\bplay\b|opera|musical|\bsong|lied|ballet|cantata|oratorio|singspiel|dram|theat|composition|\baria\b|hymn|anthem|incidental|comedy|tragedy|revue|requiem|zarzuela/i;
const PROSE = /novel|story|stories|essay|\bbook\b|memoir|diary|biograph|treatise|fiction|poe[mt]|letter|manifesto|speech|comic|literary work|written work/i;
const ART = /painting|sculpture|statue|\bprint\b|drawing|photograph|fresco|mural|collage|lithograph|relief|triptych|installation|woodcut|etching|poster|watercolou?r|portrait|engraving|mosaic|artwork|work of art|visual art/i;
export const wanted = (types, kind) => { const has = (r) => types.some((t) => r.test(t)); return kind === 'a' ? has(ART) && !types.some((t) => /film|character|typeface|building|comic|game|book|literary/i.test(t)) : !has(NOT) && !(kind === 'm' && has(PROSE) && !has(STAGE)); };
/** Whose death counts as well? For words with music (songs, operas, plays) everybody; for prose only fellow authors, because composers named there belong to a film. */
export const counts = (types, kind, relation) => relation === 'author' || kind === 'm' || types.some((t) => STAGE.test(t));
/** Years of publication that cannot be right for somebody who died in `died`: late new editions entered as if they were the first. */
export const plausibleYear = (year, died) => year <= died || (year <= 1977 && year <= died + 60);

async function main() {
  // Outside the monthly run there is nothing to ask, the build only has to turn the calendar. FORCE=yes asks anyway.
  if (old && old.format === FORMAT && process.env.FORCE !== 'yes' && (Date.parse(today) - Date.parse(old.day)) / 864e5 < 20) { console.log(`data from ${old.day} is fresh enough`); process.exit(); }
  const pool = JSON.parse(readFileSync(`${here}data/pool.json`, 'utf8')), ids = pool.map((p) => p[0]), t0 = Date.now(), lap = (n, x) => console.log(n, x, `${Math.round((Date.now() - t0) / 1000)} s`);
  const ask = async (list, size, q) => { const all = []; for (const c of chunks(list, size)) { all.push(...await sparql(q(c.map((x) => `wd:${x}`).join(' ')))); await sleep(250); } return all; };
  const group = (rows, key) => Map.groupBy(rows, (r) => r[key]);
  const labels = async (list) => { const m = new Map(); for (const r of await ask(list, 300, (v) => `SELECT ?p ?l (LANG(?l) AS ?g) WHERE { VALUES ?p { ${v} } ?p rdfs:label ?l. FILTER(LANG(?l) IN ("en","de","mul")) }`)) m.set(r.p, { ...m.get(r.p), [r.g]: r.l }); return m; };
  const deaths = group(await ask(ids, 400, (v) => `SELECT ?p ?rank ?t ?prec WHERE { VALUES ?p { ${v} } ?p p:P570 ?s. ?s wikibase:rank ?r; psv:P570 ?v. ?v wikibase:timeValue ?t; wikibase:timePrecision ?prec. BIND(REPLACE(STR(?r),"^.*#","") AS ?rank) }`), 'p'); lap('deaths', deaths.size);
  // Titles of the Wikipedia articles are better names than Wikidata's labels: common forms, and mistakes there are noticed within hours.
  const articles = async (list, m) => { for (const r of await ask(list, 300, (v) => `SELECT ?p ?s ?n WHERE { VALUES ?p { ${v} } VALUES ?s { <https://en.wikipedia.org/> <https://de.wikipedia.org/> } ?x schema:about ?p; schema:isPartOf ?s; schema:name ?n }`)) { const l = r.s.slice(8, 10), n = r.n.replace(/ \([^()]*\)$/, ''); m.set(r.p, { ...m.get(r.p), ...(n.length > 1 ? { [l]: n } : {}) }); } return m; };
  const names = await articles(ids, await labels(ids)); lap('names', names.size);
  const facts = Map.groupBy(await ask(ids, 300, (v) => `SELECT ?p ?k ?v WHERE { VALUES ?p { ${v} } VALUES (?q ?k) { (wdt:P569 "born") (wdt:P1938 "gut") (wdt:P27 "land") (wdt:P106 "job") } ?p ?q ?v }`), (r) => `${r.p} ${r.k}`), fact = (id, k) => (facts.get(`${id} ${k}`) || []).map((r) => r.v); lap('facts', facts.size);
  const sites = new Map((await ask(ids, 300, (v) => `SELECT ?p ?s ?n WHERE { VALUES ?p { ${v} } VALUES ?s { <https://en.wikisource.org/> <https://de.wikisource.org/> } ?x schema:about ?p; schema:isPartOf ?s; schema:name ?n }`)).map((r) => [`${r.p} ${r.s.slice(8, 10)}`, r.n])); lap('wikisource', sites.size);
  const found = []; for (const [k, prop] of [['t', 'P50'], ['m', 'P86'], ['a', 'P170']]) { for (const r of await ask(ids, 60, (v) => `SELECT ?a ?w ?sl WHERE { hint:Query hint:optimizer "None". VALUES ?a { ${v} } ?w wdt:${prop} ?a. ?w wikibase:sitelinks ?sl. FILTER(?sl >= 3) }`)) found.push({ ...r, k }); lap(`works ${k}`, found.length); }
  const per = group(found, 'a'), first = new Map(); for (const [a, l] of per) first.set(a, l.sort((x, y) => y.sl - x.sl || Number(x.w.slice(1)) - Number(y.w.slice(1))).slice(0, 45));
  const wids = [...new Set([...first.values()].flat().map((r) => r.w))]; lap('works to look at', wids.length);
  const kinds = await ask(wids, 400, (v) => `SELECT ?w ?x WHERE { VALUES ?w { ${v} } VALUES ?q { wdt:P31 wdt:P7937 } ?w ?q ?x }`), kindName = await labels([...new Set(kinds.map((r) => r.x))]);
  const types = Map.groupBy(kinds, (r) => r.w), typesOf = (w) => (types.get(w) || []).map((r) => kindName.get(r.x)?.en || kindName.get(r.x)?.mul || r.x); lap('types', types.size);
  const dated = []; for (const [k, prop] of [['p', 'P577'], ['i', 'P571']]) for (const r of await ask(wids, 400, (v) => `SELECT ?w ?t ?prec WHERE { hint:Query hint:optimizer "None". VALUES ?w { ${v} } ?w p:${prop} ?s. ?s wikibase:rank ?r. FILTER(?r != wikibase:DeprecatedRank) ?s psv:${prop} ?v. ?v wikibase:timeValue ?t; wikibase:timePrecision ?prec. }`)) dated.push({ ...r, k });
  const years = group(dated, 'w'); lap('years', years.size);
  const yearOf = (w, k) => { const y = (years.get(w) || []).filter((r) => r.k === k && Number(r.prec) >= 9).map((r) => Number(r.t.slice(0, 4))).filter((n) => n > 1500); return y.length ? Math.min(...y) : null; };
  const diedOf = (id) => Number((death((deaths.get(id) || []).map((x) => ({ ...x, prec: Number(x.prec) }))).day || '0').slice(0, 4)), seenType = {};
  const chosen = new Map(); for (const [a, l] of first) {
    const seen = new Set(), ok = l.filter((r) => !seen.has(r.w) && seen.add(r.w) && wanted(typesOf(r.w), r.k) && (r.k === 'a' || (yearOf(r.w, 'p') && plausibleYear(yearOf(r.w, 'p'), diedOf(a)))));
    chosen.set(a, [...ok.filter((r) => r.k !== 'a').slice(0, 14), ...ok.filter((r) => r.k === 'a').slice(0, 12)]);
  }
  for (const [a, l] of first) for (const r of l) for (const t of typesOf(r.w)) { const c = (seenType[`${r.k} ${t}`] ||= [0, 0]); c[chosen.get(a).includes(r) ? 0 : 1]++; }
  console.log('types taken/left', Object.entries(seenType).sort((x, y) => y[1][0] + y[1][1] - x[1][0] - x[1][1]).slice(0, 110).map(([t, c]) => `${t} ${c.join('/')}`).join(' | '));
  const cids = [...new Set([...chosen.values()].flat().map((r) => r.w))]; lap('works chosen', cids.length);
  const titles = await articles(cids, await labels(cids)), hand = group(await ask(cids, 250, (v) => `SELECT DISTINCT ?w ?k ?c ?d WHERE { VALUES ?w { ${v} } VALUES (?q ?k) { (wdt:P50 "author") (wdt:P86 "music") (wdt:P676 "words") (wdt:P87 "words") } ?w ?q ?c. OPTIONAL { ?c wdt:P570 ?d } }`), 'w'); lap('hands', hand.size);
  const who = await labels([...new Set([...hand.values()].flat().map((r) => r.c).filter((c) => /^Q\d+$/.test(c)))]); lap('co-authors', who.size);
  const published = (r) => YEARS[r.w]?.[0] ?? yearOf(r.w, 'p');
  const nm = (r, l) => r?.[l] || r?.mul || r?.[l === 'en' ? 'de' : 'en'] || null, bad = [], rows = [];
  for (const [id, fame, pe, pd] of pool) {
    const n = names.get(id), d = death((deaths.get(id) || []).map((x) => ({ ...x, prec: Number(x.prec) }))), en = nm(n, 'en'), de = nm(n, 'de');
    if (!en || !d.day) { bad.push(`${id} ${en}: ${d.why || 'no name'}`); continue; }
    const jobsOf = fact(id, 'job').map((x) => OCC[x]).filter(Boolean), cnt = {}; for (const f of jobsOf) cnt[f] = (cnt[f] || (f === 'pai' || f === 'lit' ? 1.2 : 0)) + 1; // the main field comes first; painters and writers are listed under many smaller trades
    const l = fact(id, 'land'), flags = `${l.includes('Q96') ? 'm' : ''}${l.some((q) => ['Q159', 'Q15180', 'Q34266'].includes(q)) ? 'r' : ''}${l.includes('Q30') ? 'u' : ''}${isAllied(l) ? 'a' : ''}${l.includes('Q41') || l.includes('Q822') ? 'g' : ''}${FRANCE.has(`${en} ${d.day.slice(0, 4)}`) ? 'f' : ''}`;
    const works = (chosen.get(id) || []).flatMap((r) => {
      if (YEARS[r.w]?.[0] === null) return []; const t = titles.get(r.w), tidy = (x) => x?.replace(/ \([^()]*\)$/, ''), a = tidy(nm(t, 'en')), b = tidy(nm(t, 'de')); if (!a || /^Q\d+$/.test(a)) return [];
      const by = group((hand.get(r.w) || []).filter((c) => c.c !== id && counts(typesOf(r.w), r.k, c.k)), 'c'), co = r.k === 'a' ? [] : [...by].map(([c, x]) => [nm(who.get(c), 'en'), x.some((c) => c.d && /^\d{4}/.test(c.d)) ? Math.max(...x.filter((c) => /^\d{4}/.test(c.d || '')).map((c) => Number(c.d.slice(0, 4)))) : null]).filter((c) => c[0]).sort((x, y) => (x[0] < y[0] ? -1 : 1));
      return co.length > 4 ? [] : [[r.w, a, b === a ? a : b, r.k === 'a' ? yearOf(r.w, 'i') || yearOf(r.w, 'p') : published(r), Number(r.sl), r.k === 'a' ? 1 : 0, co]];
    });
    rows.push([id, en, de, Number((fact(id, 'born')[0] || '').slice(0, 4)) || null, d.day, d.alt, Object.entries(cnt).sort((x, y) => y[1] - x[1]).map((x) => x[0]).join(' '), flags, fame, fact(id, 'gut')[0] || null, sites.get(`${id} en`) || null, sites.get(`${id} de`) || null, pe, pd, works]);
  }
  console.log('left out', bad.length, bad.slice(0, 40).join(' | '));
  const w = rows.reduce((s, r) => s + r[14].length, 0), ow = old?.people.reduce((s, r) => s + r[14].length, 0);
  if (rows.length < pool.length * 0.95 || (ow && w < ow * 0.9)) throw new Error(`only ${rows.length} people and ${w} works, keeping last month's file`);
  // Dates of death hardly ever change. Many changes at once mean that something is wrong with the question or the source.
  if (old) { const was = new Map(old.people.map((r) => [r[0], r[4].slice(0, 4)])), moved = rows.filter((r) => was.has(r[0]) && was.get(r[0]) !== r[4].slice(0, 4)); console.log('changed years of death', moved.map((r) => `${r[1]} ${was.get(r[0])} > ${r[4]}`).join(', ') || 'none'); if (moved.length > 15) throw new Error(`${moved.length} years of death changed at once, keeping last month's file`); }
  writeFileSync(file, `{"day":"${today}","format":${FORMAT},"people":[\n${rows.map((r) => JSON.stringify(r)).join(',\n')}\n]}\n`); lap('people', rows.length); console.log('works', w);
}
if (import.meta.url === `file://${process.argv[1]}`) await main();
