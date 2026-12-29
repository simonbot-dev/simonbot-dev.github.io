// Every sentence of the site in both languages. No pronouns for people anywhere: the source does not tell us which one is right.
const MEN = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const MDE = ['Januar', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember'];
const parts = (d) => d.split('-').length;
const poss = (n) => (/[sxzß’']$/i.test(n) ? `${n}’` : `${n}’s`);
const gen = (n) => (/[sxzß’']$/i.test(n) ? `${n}’` : `${n}s`);
const list = (a, and) => (a.length < 2 ? a.join('') : `${a.slice(0, -1).join(', ')} ${and} ${a.at(-1)}`);

export const L = {
  en: {
    lang: 'en', home: '', author: (s) => `author/${s}/`, year: (y) => `year/${y}/`, country: (c) => `country/${c.id}/`, about: 'about/', any: 'any-author/', years: 'year/', countries: 'country/',
    site: 'Free on New Year’s Day', other: 'Deutsch', nav: { years: 'By year', countries: 'By country', any: 'Any author', about: 'About the data' },
    day: (d) => { const [y, m, t] = d.split('-').map(Number); return t ? `${t}\u00a0${MEN[m - 1]} ${y}` : m ? `${MEN[m - 1]} ${y}` : `${y}`; },
    on(d) { return `${['in', 'in', 'on'][parts(d) - 1]} ${this.day(d)}`; },
    stamp: (y) => `1 JAN ${y}`, jan: (y) => `1\u00a0January ${y}`, poss, list: (a) => list(a, 'and'),
    fields: { lit: 'literature', dra: 'theatre', phi: 'philosophy', mus: 'music', pai: 'painting', scu: 'sculpture', pho: 'photography', gra: 'graphic art', art: 'art', arc: 'architecture', his: 'history', sci: 'science', psy: 'psychology', the: 'theology', jou: 'journalism', film: 'film', exp: 'travel', eco: 'social science' },
  },
  de: {
    lang: 'de', home: 'de/', author: (s) => `de/${s}/`, year: (y) => `de/jahr/${y}/`, country: (c) => `de/land/${c.dePath}/`, about: 'de/ueber/', any: 'de/tabelle/', years: 'de/jahr/', countries: 'de/land/',
    site: 'Ab wann gemeinfrei?', other: 'English', nav: { years: 'Nach Jahr', countries: 'Nach Land', any: 'Todesjahre', about: 'Über die Daten' },
    day: (d) => { const [y, m, t] = d.split('-').map(Number); return t ? `${t}.\u00a0${MDE[m - 1]} ${y}` : m ? `${MDE[m - 1]} ${y}` : `${y}`; },
    on(d) { return `${['im Jahr', 'im', 'am'][parts(d) - 1]} ${this.day(d)}`; },
    stamp: (y) => `1. JAN. ${y}`, jan: (y) => `1.\u00a0Januar ${y}`, poss: gen, list: (a) => list(a, 'und'),
    fields: { lit: 'Literatur', dra: 'Theater', phi: 'Philosophie', mus: 'Musik', pai: 'Malerei', scu: 'Bildhauerei', pho: 'Fotografie', gra: 'Grafik', art: 'Kunst', arc: 'Architektur', his: 'Geschichte', sci: 'Wissenschaft', psy: 'Psychologie', the: 'Theologie', jou: 'Journalismus', film: 'Film', exp: 'Reisen', eco: 'Gesellschaft' },
  },
};
