// The heart of the site: when does what become free, country by country. Every line was read at the law or the responsible office on 29 December 2026.
// A country that could not be confirmed is left out (Mexico: several older terms overlap; Russia: extra years depend on a person's war service).
//
// All terms here run to the end of a calendar year, so works always become free on a 1 January. `year` below is the year of that 1 January.
const plus = (n) => (p) => ({ year: p.died + n + 1 });

/** Allied countries whose works got extra protection in Japan for the war years (about 10 to 11.5 years, works made before 28 April 1952). */
export const ALLIED = ['Q30', 'Q145', 'Q174193', 'Q142', 'Q16', 'Q408', 'Q155', 'Q55', 'Q29999', 'Q20', 'Q31', 'Q258', 'Q41', 'Q664', 'Q822', 'Q854', 'Q843'];

/** id, names, `sure`: death years from which the date (not only the fact) is certain, because older terms were shorter. free(p) → {year, state?}
 *  state 'open' = not calculated, 'nodate' = free, but since when is unsure, 'least' = not before this year. 'music' = French extra years for music from the two wars.
 *  p = {died, before1987 (died before 7 Dec 1987), fr (officially "died for France"), composer, allied, long (Greek or Lebanese), old (born before 1925, so works may predate 1948)} */
export const COUNTRIES = [
  { id: 'germany', de: 'Deutschland', en: 'Germany', dePath: 'deutschland', in: { en: 'in Germany', de: 'in Deutschland' }, term: 70, sure: 1915, free: plus(70),
    law: ['Urheberrechtsgesetz § 64, § 65, § 69', 'https://www.gesetze-im-internet.de/urhg/__64.html'] },
  { id: 'austria', de: 'Österreich', en: 'Austria', dePath: 'oesterreich', in: { en: 'in Austria', de: 'in Österreich' }, term: 70, sure: 1925, free: plus(70),
    law: ['Urheberrechtsgesetz § 60, § 64', 'https://www.ris.bka.gv.at/GeltendeFassung.wxe?Abfrage=Bundesnormen&Gesetzesnummer=10001848'] },
  { id: 'switzerland', de: 'Schweiz', en: 'Switzerland', dePath: 'schweiz', in: { en: 'in Switzerland', de: 'in der Schweiz' }, term: 70, sure: 1916, free: (p) => ({ year: p.died + (p.died <= 1942 ? 51 : 71) }),
    law: ['Urheberrechtsgesetz (SR 231.1) Art. 29 to 32', 'https://www.fedlex.admin.ch/eli/cc/1993/1798_1798_1798/de'] },
  { id: 'united-kingdom', de: 'Vereinigtes Königreich', en: 'United Kingdom', dePath: 'vereinigtes-koenigreich', in: { en: 'in the United Kingdom', de: 'im Vereinigten Königreich' }, term: 70, sure: 1925, free: plus(70),
    law: ['Copyright, Designs and Patents Act 1988, section 12', 'https://www.legislation.gov.uk/ukpga/1988/48/section/12'] },
  { id: 'france', de: 'Frankreich', en: 'France', dePath: 'frankreich', in: { en: 'in France', de: 'in Frankreich' }, term: 70, sure: 1925,
    free: (p) => (p.fr ? { state: 'fr', year: p.died + 71 } : p.composer && p.old ? { state: 'music', year: p.died + 71 } : { year: p.died + 71 }),
    law: ['Code de la propriété intellectuelle, L123-1, L123-8 to L123-10', 'https://www.legifrance.gouv.fr/codes/article_lc/LEGIARTI000006278936'] },
  { id: 'spain', de: 'Spanien', en: 'Spain', dePath: 'spanien', in: { en: 'in Spain', de: 'in Spanien' }, term: 80, sure: 1916, free: (p) => ({ year: p.died + (p.died < 1987 || p.before1987 ? 81 : 71) }),
    law: ['Ley de Propiedad Intelectual, Art. 26, 30 and fourth transitional provision', 'https://www.boe.es/buscar/act.php?id=BOE-A-1996-8930'] },
  { id: 'european-union', de: 'Übrige EU-Staaten', en: 'Rest of the EU', dePath: 'europaeische-union', in: { en: 'in the rest of the EU', de: 'in den übrigen EU-Staaten' }, term: 70, sure: 1925, free: plus(70),
    law: ['Directive 2006/116/EC, Articles 1, 7, 8 and 10', 'https://eur-lex.europa.eu/legal-content/EN/TXT/HTML/?uri=CELEX:32006L0116'] },
  { id: 'united-states', de: 'USA', en: 'United States', dePath: 'usa', in: { en: 'in the United States', de: 'in den USA' }, term: 95, byWork: true, free: () => ({ byWork: true }),
    law: ['Copyright Act, 17 U.S.C. §§ 302 to 305', 'https://www.copyright.gov/title17/92chap3.html'] },
  { id: 'canada', de: 'Kanada', en: 'Canada', dePath: 'kanada', in: { en: 'in Canada', de: 'in Kanada' }, term: 70, sure: 1916, free: (p) => ({ year: p.died + (p.died <= 1971 ? 51 : 71) }),
    law: ['Copyright Act, section 6', 'https://laws-lois.justice.gc.ca/eng/acts/C-42/section-6-20221230.html'] },
  { id: 'australia', de: 'Australien', en: 'Australia', dePath: 'australien', in: { en: 'in Australia', de: 'in Australien' }, term: 70, sure: 1916, free: (p) => ({ year: p.died + (p.died <= 1954 ? 51 : 71) }),
    law: ['Copyright Act 1968, terms as listed by the Australian Government', 'https://www.infrastructure.gov.au/sites/default/files/fact_sheet_copyright_terms_0.pdf'] },
  { id: 'new-zealand', de: 'Neuseeland', en: 'New Zealand', dePath: 'neuseeland', in: { en: 'in New Zealand', de: 'in Neuseeland' }, term: 50, sure: 1916, free: plus(50), changing: 1976,
    law: ['Copyright Act 1994, section 22', 'https://www.iponz.govt.nz/get-ip/copyright/duration/'] },
  { id: 'japan', de: 'Japan', en: 'Japan', dePath: 'japan', in: { en: 'in Japan', de: 'in Japan' }, term: 70, sure: 1935,
    free: (p) => (p.died <= 1967 ? { state: p.allied && p.old ? (p.died >= (p.long ? 1956 : 1958) ? 'open' : 'nodate') : undefined, year: p.died + 51 } : { state: p.allied && p.old ? 'least' : undefined, year: p.died + 71 }), // 50 years + 3,794 to 3,929 days had run out by 30 Dec 2018 for deaths up to 1957 (Greece and Lebanon: more days)
    law: ['Copyright Act, Articles 51 to 58, explained by the Agency for Cultural Affairs', 'https://www.bunka.go.jp/seisaku/chosakuken/hokaisei/kantaiheiyo_chosakuken/1411890.html'] },
  { id: 'south-korea', de: 'Südkorea', en: 'South Korea', dePath: 'suedkorea', in: { en: 'in South Korea', de: 'in Südkorea' }, term: 70, sure: 1957, free: (p) => ({ year: p.died + (p.died <= 1962 ? 51 : 71) }),
    law: ['Copyright Act, Articles 39 to 44', 'https://www.copyright.or.kr/eng/laws-and-treaties/copyright-law/chapter02/section04.do'] },
  { id: 'india', de: 'Indien', en: 'India', dePath: 'indien', in: { en: 'in India', de: 'in Indien' }, term: 60, sure: 1941, free: plus(60),
    law: ['Copyright Act 1957, section 22', 'https://copyright.gov.in/Copyright_Act_1957/chapter_v.html'] },
  { id: 'china', de: 'China', en: 'China', dePath: 'china', in: { en: 'in China', de: 'in China' }, term: 50, sure: 1942, free: plus(50),
    law: ['Copyright Law, Article 23', 'https://subsites.chinadaily.com.cn/npc/2020-11/11/c_674691_2.htm'] },
  { id: 'south-africa', de: 'Südafrika', en: 'South Africa', dePath: 'suedafrika', in: { en: 'in South Africa', de: 'in Südafrika' }, term: 50, sure: 1930, free: plus(50),
    law: ['Copyright Act 98 of 1978, section 3', 'https://publishsa.co.za/wp-content/uploads/2021/07/Copyright-Act-98-Of-1978.pdf'] },
  { id: 'brazil', de: 'Brasilien', en: 'Brazil', dePath: 'brasilien', in: { en: 'in Brazil', de: 'in Brasilien' }, term: 70, sure: 1938, free: plus(70),
    law: ['Lei 9.610/1998, Art. 41', 'https://www.planalto.gov.br/ccivil%5F03/LEIS/L9610.htm'] },
];

/** USA: a work published up to 1977 is free on 1 January, 96 calendar years after the year of publication at the latest. Later works follow other rules. */
export const usFree = (published) => (published <= 1977 ? published + 96 : null);
/** The newest year of publication that is free in the USA on the given day. */
export const usLine = (year) => year - 96;

/** Everything about one person on one day. person: {died: year or null, ...}. year = calendar year of today. */
export const statusOf = (person, year) => COUNTRIES.map((c) => {
  const f = c.free(person);
  if (f.byWork) return { c, byWork: true };
  const past = f.year <= year;
  if (f.state === 'open') return { c, year: f.year, open: true };
  if (f.state === 'fr') return year >= f.year + 25 ? { c, year: f.year, free: true, date: false } : { c, year: f.year, open: true }; // died for France: 94 years and 272 days at most
  if (f.state === 'music') return year >= f.year + 15 ? { c, year: f.year, free: true, date: false } : past ? { c, year: f.year, open: true } : { c, year: f.year, least: true }; // war years add up to 14 years and 272 days
  if (f.state === 'least') return past ? { c, year: f.year, open: true } : { c, year: f.year, least: true };
  return { c, year: f.year, free: past, date: !past || (f.state !== 'nodate' && person.died >= c.sure && f.year > 1990), changing: !past && c.changing && person.died > c.changing };
});
