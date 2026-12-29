// The compact file in git and what it means. One person = one array, so that a year of monthly updates stays readable and small.
import { readFileSync } from 'node:fs';
import { ALLIED } from './rules.mjs';
/** Wikidata occupations we count as "makes works", and the field each belongs to. */
export const OCC = {
  Q36180: 'lit', Q49757: 'lit', Q6625963: 'lit', Q11774202: 'lit', Q4853732: 'lit', Q4263842: 'lit', Q15296811: 'gra', Q18939491: 'lit', Q214917: 'dra', Q28389: 'dra', Q4964182: 'phi', Q36834: 'mus', Q822146: 'mus', Q753110: 'mus',
  Q1028181: 'pai', Q3391743: 'pai', Q483501: 'pai', Q1281618: 'scu', Q33231: 'pho', Q42973: 'arc', Q1925963: 'gra', Q644687: 'gra', Q1114448: 'gra', Q715301: 'gra', Q11569986: 'gra', Q627325: 'gra', Q5322166: 'gra', Q188094: 'eco', Q2306091: 'eco', Q4773904: 'eco',
  Q212980: 'psy', Q3410028: 'psy', Q1234713: 'the', Q201788: 'his', Q1930187: 'jou', Q169470: 'sci', Q170790: 'sci', Q901: 'sci', Q593644: 'sci', Q11900058: 'exp',
};
/** authors.json, with how known somebody is and the page addresses taken from pool.json, where they are decided. */
export function load(file, pool) {
  const d = JSON.parse(readFileSync(file, 'utf8')); if (pool) { const m = new Map(JSON.parse(readFileSync(pool, 'utf8')).map((p) => [p[0], p])); for (const r of d.people) { const p = m.get(r[0]); if (p) { [r[8], r[12], r[13]] = [p[1], p[2], p[3]]; r[15] = p[4]; r[16] = p[5]; } } } return d;
}
/** Row in git: [id, name en, name de, born, death (YYYY-MM-DD or shorter), other years of death, fields, flags, fame, gutenberg, wikisource en, wikisource de, page en, page de, works]
 *  flags: u = US citizen, a = Allied country (Japan), g = Greece or Lebanon, f = died for France, m = Mexican, r = Russian or Soviet citizen (both countries are not calculated). Work: [id, title en, title de, year, fame, art, [[co-author, year of death or null], ...]] */
export function person([id, en, de, born, death, alt, fields, flags, fame, gut, wse, wsd, pe, pd, works, known, home]) {
  const died = death ? Number(death.slice(0, 4)) : null, all = fields.split(' ').filter(Boolean), f = known ? [known, ...all.filter((x) => x !== known)] : all;
  return { id, name: { en, de }, born, death, died, alt, fields: f.length ? f : ['lit'], known, home: !!home, fame, gut, ws: { en: wse, de: wsd }, page: { en: pe, de: pd }, us: flags.includes('u'), allied: flags.includes('a'), long: flags.includes('g'), fr: flags.includes('f'), mx: flags.includes('m'), ru: flags.includes('r'),
    composer: known ? known === 'mus' : f.includes('mus'), old: (born ?? 1900) < 1925, before1987: death < '1987-12-07', is: (x) => f.includes(x),
    works: works.map(([wid, ten, tde, year, wf, art, co]) => ({ id: wid, title: { en: clean(ten), de: clean(tde) }, year, fame: wf, art: !!art, co })) };
}
const clean = (t) => t.replace(/[\ufe20-\ufe2f]/g, ''); // library marks from transliterated titles
export const isAllied = (countries) => countries.some((c) => ALLIED.includes(c));
