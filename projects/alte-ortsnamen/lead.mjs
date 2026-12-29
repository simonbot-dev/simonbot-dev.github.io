// Reads the old names of a place out of the first sentence of its article in the German Wikipedia (CC BY-SA 4.0).
// '''Jeleniowo''' ({{DeS|'''Jellinowen''', 1938 bis 1945 '''Gellen (Ostpr.)'''}}) ist ein Dorf ...  ->  de Jellinowen, de Gellen (Ostpr.) 1938 to 1945
const LANG = { deutsch: 'de', dt: 'de', polnisch: 'pl', tschechisch: 'cs', slowakisch: 'sk', ungarisch: 'hu', ukrainisch: 'uk', russisch: 'ru', litauisch: 'lt', lettisch: 'lv', estnisch: 'et', rumänisch: 'ro', kroatisch: 'hr', serbisch: 'sr', slowenisch: 'sl', italienisch: 'it', jiddisch: 'yi', hebräisch: 'he', latein: 'la', lateinisch: 'la', lat: 'la', weißrussisch: 'be', belarussisch: 'be', kaschubisch: 'csb', sorbisch: 'sb', obersorbisch: 'sb', schlesisch: 'szl', oberschlesisch: 'szl', niederdeutsch: 'nds', plattdeutsch: 'nds', schwedisch: 'sv', dänisch: 'da', französisch: 'fr', englisch: 'en', türkisch: 'tr', griechisch: 'el', bulgarisch: 'bg', prußisch: 'prg', altpreußisch: 'prg', masurisch: 'pl', livisch: 'liv', finnisch: 'fi', romani: 'rom', ruthenisch: 'rue', russinisch: 'rue', mundartlich: 'dialect', siebenbürgisch: 'dialect', lokal: 'dialect', wörtlich: 'gloss', etwa: 'gloss', sinngemäß: 'gloss' };
import { plain } from './model.mjs';

/** Everything before "ist ein Dorf", with templates turned into plain marks: ‹de› opens a language, ‹› closes it. */
export function head(text) {
  let t = text.replace(/<ref[^>]*\/>|<ref.*?<\/ref>|<!--.*?-->/gs, '').replace(/<nowiki\s*\/?>/g, '').replace(/&nbsp;/g, ' ');
  t = t.replace(/\{\{(?:IPA|Audio|Lautschrift|Coordinate|Höhe|Anker|Polnische Aussprache)[^{}]*\}\}/gi, '').replace(/\[\s*\[\[[^\]]*IPA[^\]]*\]\]\s*\]|\[\s*\]/g, '');
  t = t.replace(/\{\{lang\|([a-z-]+)\|([^{}|]*)((?:\|[a-z]+=[^{}|]*)*)\}\}/gi, (_, a, b, c) => `${b} (${[...c.matchAll(/\|([a-z]+)=([^|]*)/g)].map((m) => `‹${m[1]}›''${m[2].replace(/''+/g, '').split(' / ').join("'' oder ''")}''‹›`).join(', ')})`);
  t = t.replace(/\{\{([a-z]{2,3})(?:-[a-z]+)?S\}\}/gi, (_, l) => `‹${l.toLowerCase()}›`).replace(/\{\{([a-z]{2,3})(?:-[a-z]+)?S\|([^{}|]*)(?:\|[^{}]*)?\}\}/gi, (_, l, x) => `‹${l.toLowerCase()}›${/''|„/.test(x) ? x : `''${x}''`}‹›`);
  t = t.replace(/\{\{[^{}]*\}\}/g, ''); let depth = 0;
  for (let i = 0; i < t.length; i++) { if (t[i] === '(') depth++; else if (t[i] === ')') depth = Math.max(0, depth - 1); else if (depth === 0 && /^ (ist|sind|war|waren|liegt|wurde|bezeichnet|gehört)\b/.test(t.slice(i, i + 13))) return t.slice(0, i); }
  return t.slice(0, 500);
}
const REGION = /^(Hinter|Vor|Ost|West|Nieder|Ober|Neu)?(pommern|Pommern|preußen|Preußen|schlesien|Schlesien|lausitz|Lausitz|Wartheland|mark|Pr\.|Ostpr\.|Westpr\.|O\. ?S\.|Schles\.)$/;
const year = (a, b) => (b.length === 2 ? a.slice(0, 2) + b : b);
const DATES = [
  [/^(?:von |zwischen )?(1[0-9]\d\d|20\d\d)\s*(?:bis|–|-|—|und)\s*((?:1[0-9]|20)?\d\d)(?!\d)/, (m) => [m[1], year(m[1], m[2])]],
  [/^(?:bis|vor)(?: zum Jahr| Anfang| Ende| Mai| Januar)? (1[0-9]\d\d|20\d\d)/, (m) => ['', m[1]]], [/^(?:seit|ab|nach) (1[0-9]\d\d|20\d\d)/, (m) => [m[1], '']],
];
/** Names in the order of the sentence: { name, lang, from, to, old }. lang '' = the article does not say. */
export function names(text) {
  const t = head(text), out = []; let i = 0, lang = '', span = null, old = false, first = true, depth = 0;
  while (i < t.length) {
    const s = t.slice(i); let m;
    if ((m = s.match(/^‹([a-z]*)›/))) { if (m[1]) lang = m[1]; span = null; old = false; i += m[0].length; continue; }
    if ((m = s.match(/^('{2,5})(.+?)\1(?!')/)) || (m = s.match(/^([„“"])([^“”"]+)[“”"]/))) {
      let n = plain(m[2]).replace(/[,;:\s]+$/, '').replace(/^[,;:\s]+/, ''); if ((n.match(/\(/g) || []).length !== (n.match(/\)/g) || []).length) n = n.replace(/[()]/g, ''); i += m[0].length;
      const parts = n.split(/\s*\/\s*|\s+(?:oder|bzw\.|und|auch)\s+/).filter(Boolean);
      for (const p of parts) if (!/[‹›\[\]|]/.test(p) && !REGION.test(p) && p.length > 1 && p.length < 60 && !/\d{3}|=|\{|\}|^[\p{Ll}(]|[^\p{Script=Latin}\p{P}\p{Zs}\d]/u.test(p)) out.push({ name: p, lang: first ? 'today' : depth ? lang : lang || 'also', from: span?.[0] || '', to: span?.[1] || '', old });
      if (first) first = false; continue;
    }
    if (s[0] === '(') { depth++; i++; continue; } if (s[0] === ')') { depth = Math.max(0, depth - 1); if (!depth) { lang = ''; span = null; } i++; continue; }
    if (s[0] === ';') { span = null; old = false; i++; continue; }
    if (/^[,–—-]/.test(s)) { if (!/^[–—-]/.test(s)) { span = null; } i++; continue; }
    let hit = false; for (const [re, f] of DATES) if ((m = s.match(re))) { span = f(m); i += m[0].length; hit = true; break; } if (hit) continue;
    if ((m = s.match(/^\d{4}(?=:?\s*(?:auch |noch )?')/))) { old = true; i += 4; continue; } // "1304: ''Reinprechtsdorf''"
    if ((m = s.match(/^(deutsch|dt\.) und \p{L}+/u))) { lang = 'de'; span = null; old = false; i += m[0].length; continue; }
    if ((m = s.match(/^(?:\[\[[^\]|]*\|)?([\p{L}]+)\.?(?:\]\])?/u))) {
      const w = m[1].toLowerCase(), known = LANG[w] || (/^(?!umgangssprachlich)\p{Ll}{4,}isch$/u.test(m[1]) && 'x'); if (known && !(known === 'gloss' && lang !== 'de')) { lang = known; span = null; old = false; i += m[0].length;
        // "deutsch: Kopnitz" and "(deutsch Lampersdorf)" without any quotation
        const b = t.slice(i).match(/^:?\s+((?:Bad |Groß |Klein |Neu |Alt |Ober |Nieder |Deutsch |Sankt |St\. )?\p{Lu}[\p{L}.-]+(?: (?:am|an der|im|in der|bei|ob|auf der) \p{Lu}\p{L}+)?)\s*[,;)]/u); if (b && depth) { out.push({ name: b[1], lang, from: '', to: '', old: false }); i += b[0].length - 1; } continue; }
      if (/^(früher|älter|ältere|ehemals|ehemalig|historisch|veraltet|ursprünglich|einst|zuvor)$/.test(w)) old = true;
      i += m[0].length; continue;
    }
    if (s.startsWith('[[')) { const e = s.indexOf(']]'); i += e > 0 ? e + 2 : 2; continue; }
    i++;
  }
  return out;
}
/** The German names among them, each once. In a list that starts "bis 1945 ''Klein Dammer''" the language is not written, but clear for places east of the Oder. */
export function german(text) {
  const l = names(text), today = l.find((x) => x.lang === 'today')?.name || '', seen = new Set(), out = [];
  for (const x of l) { const de = x.lang === 'de' || (x.lang === '' && /^19(18|19|20|45)$/.test(x.to) && !/[ąćęłńóśźżčďěňřšťůžýáíéúőű]/i.test(x.name)); if (!de || seen.has(x.name)) continue; seen.add(x.name); out.push({ name: x.name, from: x.from, to: x.to, ...(x.old && { old: true }) }); }
  return { today, names: out };
}
