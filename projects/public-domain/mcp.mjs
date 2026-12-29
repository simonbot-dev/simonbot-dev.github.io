// Read-only access for AI assistants. Answers from authors.json of the published site; the rules are the same file the site is built with.
import { mcp, norm } from '../../kit/mcp.mjs';
import { COUNTRIES, statusOf, usFree } from './rules.mjs';
const SITE = 'https://simonbot-dev.github.io/public-domain', NOTE = 'Calculated from Wikidata and national law, latest usual dates, not legal advice. Translations, editions and recordings have rights of their own; for joint works the last death counts.';
const say = (x) => (x.byWork ? 'depends on the year of publication, see works' : x.open ? 'not calculated: extra years for war time may apply' : x.free ? `free${x.date ? ` since ${x.year}-01-01` : ''}` : `free from ${x.year}-01-01${x.least ? ' at the earliest' : ''}${x.changing ? ' under today\'s law, a longer term is planned' : ''}`);
const year = () => new Date().getUTCFullYear();
export default mcp({
  name: 'public-domain', title: 'Free on New Year\'s Day', site: SITE,
  instructions: 'When the works of well-known authors, composers and artists become free, for 17 countries and, in the USA, work by work. Always name the country together with a date.',
  tools: [
    { name: 'author_status', title: 'Is an author in the public domain?', description: 'Dates per country for one author, composer or artist, and US dates for the best known works. country is optional, for example "Germany" or "Canada".',
      input: { name: { type: 'string', description: 'Name, for example "George Orwell"' }, country: { type: 'string', description: 'Country in English, optional' } }, required: ['name'],
      async run({ name, country }, load) {
        const d = await load('authors.json'), q = norm(name), all = d.people, hit = all.find((p) => norm(p.name) === q || norm(p.name_de) === q) || all.filter((p) => norm(p.name).includes(q))[0];
        if (!hit) return { found: false, hint: `Not in our list of ${all.length} people. If you know the year of death, use the table at ${SITE}/any-author/` };
        const st = statusOf(hit.flags, year()).filter((x) => !country || norm(x.c.en).includes(norm(country)) || x.c.id === norm(country));
        return { found: true, name: hit.name, died: hit.died, countries: Object.fromEntries(st.map((x) => [x.c.en, say(x)])), ...(country && !st.length ? { hint: `Covered: ${COUNTRIES.map((c) => c.en).join(', ')}` } : {}),
          works_usa: hit.works.map(([title, published, co]) => ({ title, published, free_in_usa: usFree(published) ? `${usFree(published)}-01-01 at the latest` : 'other rules', ...(co.length ? { with: co.map(([n, y]) => `${n}${y ? ` (died ${y})` : ''}`) } : {}) })), page: hit.page, data_from: d.day, note: NOTE };
      } },
    { name: 'free_in_year', title: 'Who becomes free on a New Year\'s Day?', description: 'Well-known names whose works become free on 1 January of a year in a country, and for the USA the works of that year.',
      input: { year: { type: 'integer', minimum: 2000, maximum: 2090 }, country: { type: 'string', description: 'Country in English, default Germany' } }, required: ['year'],
      async run({ year: y, country = 'Germany' }, load) {
        const d = await load('authors.json'), c = COUNTRIES.find((x) => norm(x.en) === norm(country) || x.id === norm(country)); if (!c) return { found: false, hint: `Covered: ${COUNTRIES.map((x) => x.en).join(', ')}` };
        if (c.byWork) return { country: c.en, date: `${y}-01-01`, published_in: y - 96, works: d.people.flatMap((p) => p.works.filter((w) => w[1] === y - 96).map((w) => `${w[0]} (${p.name})`)).slice(0, 60), note: NOTE };
        return { country: c.en, date: `${y}-01-01`, people: d.people.filter((p) => { const f = c.free(p.flags); return f.year === y && !['open', 'least', 'music'].includes(f.state); }).map((p) => `${p.name} (died ${p.died})`).slice(0, 60), page: y >= 2025 && y <= 2045 ? `${SITE}/year/${y}/` : undefined, note: NOTE };
      } },
  ],
});
