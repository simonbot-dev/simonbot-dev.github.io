// Access for AI assistants: two questions, answered from the files on the website.
import { mcp, norm } from '../../kit/mcp.mjs';
import cfg from './site.json' with { type: 'json' };
const site = cfg.origin + cfg.base, words = (c) => (!c || c === '?' ? null : c === '0' ? 'no fee' : c === '-' ? null : c.split(';').map((x) => `${x.slice(3)} ${x.slice(0, 3)}`).join(' or '));
const NOTE = 'List price: what the journal asks, as stated in the DOAJ journal list, usually before tax. Median paid: what institutions were billed in euros with value added tax, from OpenAPC (Open Database License 1.0). They are different measures: do not subtract or mix them.';
export const fee = (d, q) => {
  const issn = String(q).trim().toUpperCase(), n = norm(q), rows = d.rows.map((r) => [r[0].includes(issn) || norm(r[1]) === n ? 0 : norm(r[1]).startsWith(n) ? 1 : norm(r[1]).includes(n) ? 2 : 9, r]).filter((x) => x[0] < 9).sort((a, b) => a[0] - b[0]);
  const exact = rows.filter((x) => x[0] === 0), hits = (exact.length ? exact : rows).slice(0, 5).map(([, r]) => {
    const old = /^\d{4}-\d\d-\d\d:/.test(r[3] || ''), code = old ? r[3].slice(11) : r[3];
    return { journal: r[1], issn: r[0], publisher: r[2], list_price: words(code), list_price_as_of: old ? r[3].slice(0, 10) : code ? d.day : null, ...(old ? { note: 'not in the current list, last known price' } : {}), price_first_listed: r[4], rise_since_january_2018: r[5] === null ? null : `${Math.round(r[5] * 100)}%`, median_paid_eur: r[7], paid_year: r[6], payments_that_year: r[8], page: r[9] ? `${site}/${r[9]}` : null };
  });
  return { found: hits.length, journals: hits, explanation: NOTE, sources: `${site}/about/` };
};
export const free = (d, q, english = true) => {
  const n = norm(q), names = Object.keys(d.subjects), name = names.find((x) => norm(x) === n) || names.find((x) => norm(x).includes(n)) || names.find((x) => n.includes(norm(x)));
  if (!name) return { found: 0, subjects: names };
  const l = d.subjects[name].filter((r) => !english || r[3]).slice(0, 25);
  return { subject: name, found: l.length, as_of: d.day, journals: l.map(([journal, publisher, issn, eng, weeks, articles, home]) => ({ journal, publisher, issn, accepts_english: eng, weeks_to_publication: weeks, articles_on_record: articles, home })), explanation: 'Journals that state in the DOAJ journal list that they charge authors no fee, most articles first. No statement about quality.' };
};
export default mcp({ name: 'journal-fees', title: 'Journal Fees', site, instructions: `Publication fees (APCs) of journals: list prices with history since 2015, and separately what universities paid. ${NOTE}`, tools: [
  { name: 'journal_fee', title: 'What a journal charges authors', description: 'List price of a journal (article processing charge), its rise since 2018, and the median that universities paid. Search by name or ISSN.', input: { journal: { type: 'string', description: 'Name or ISSN, e.g. "Scientific Reports" or "2045-2322"' } }, required: ['journal'], run: async (a, load) => fee(await load('api/journals.json'), a.journal) },
  { name: 'free_journals', title: 'Journals without a fee in a subject', description: 'Open access journals that charge authors nothing, by subject.', input: { subject: { type: 'string', description: 'e.g. "oncology", "computer science"' }, english_only: { type: 'boolean', description: 'only journals that accept English, default true' } }, required: ['subject'], run: async (a, load) => free(await load('api/free.json'), a.subject, a.english_only !== false) },
] });
