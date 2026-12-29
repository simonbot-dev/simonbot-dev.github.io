// Reading and reckoning, without network or files, so that every step can be tested.
import { subjectsOf } from './subjects.mjs';

/** Rows of a CSV as objects with only the wanted columns. Copes with quotes, commas and line breaks inside fields. */
export function table(text, want) {
  let i = text.charCodeAt(0) === 0xfeff ? 1 : 0, head = null, pick = null, row = [], out = [];
  const end = () => { if (!head) { head = row; pick = want.map((w) => head.indexOf(w)); const no = want.filter((w, k) => pick[k] < 0); if (no.length) throw new Error(`column missing: ${no.join(', ')}`); } else if (row.length > 1) { const o = {}; want.forEach((w, k) => { o[w] = row[pick[k]] ?? ''; }); out.push(o); } row = []; };
  for (const n = text.length; i < n;) {
    if (text[i] === '"') { let s = '', j = i + 1; for (;;) { const k = text.indexOf('"', j); if (k < 0) throw new Error('unclosed quote'); s += text.slice(j, k); if (text[k + 1] === '"') { s += '"'; j = k + 2; } else { i = k + 1; break; } } row.push(s); }
    else { let j = i; while (j < n && text[j] !== ',' && text[j] !== '\n') j++; row.push(text.slice(i, j).replace(/\r$/, '')); i = j; }
    if (text[i] === '\r') i++;
    if (text[i] === ',') { i++; if (i === n || text[i] === '\n') row.push(''); } else { i++; end(); }
  }
  if (row.length) end();
  return out;
}

const issnOf = (s) => { const t = String(s || '').trim().toUpperCase(); return /^\d{4}-\d{3}[\dX]$/.test(t) ? t : null; };
/** "2490 EUR; 2850 USD" to "EUR2490;USD2850"; "0" = no fee; "?" = says there is one, not how much. The same writing as in data/archive.tsv. */
export const feeCode = (yes, amount) => (yes === 'No' ? '0' : yes !== 'Yes' ? '?' : [...new Set([...String(amount).matchAll(/(\d+) ([A-Z]{3})\b/g)].filter((m) => +m[1]).map((m) => m[2] + +m[1]))].sort().join(';') || '?');
export const amounts = (code) => (/^[A-Z]/.test(code || '') ? Object.fromEntries(code.split(';').map((x) => [x.slice(0, 3), +x.slice(3)])) : {});

export const quantile = (sorted, q) => { const p = (sorted.length - 1) * q, a = Math.floor(p); return sorted[a] + (sorted[Math.min(a + 1, sorted.length - 1)] - sorted[a]) * (p - a); };
/** [number of payments, median, 10th percentile, 90th percentile], whole euros */
export const stat = (l) => { const s = Float64Array.from(l).sort(); return [s.length, ...[0.5, 0.1, 0.9].map((q) => Math.round(quantile(s, q)))]; };
export const median = (l) => quantile(Float64Array.from(l).sort(), 0.5);

const D = { t: 'Journal title', u: 'Journal URL', p1: 'Journal ISSN (print version)', p2: 'Journal EISSN (online version)', lang: 'Languages in which the journal accepts manuscripts', pub: 'Publisher', country: 'Country of publisher', lic: 'Journal license', weeks: 'Average number of weeks between article submission and publication', apc: 'APC', amt: 'APC amount', url: 'APC information URL', waive: 'Journal waiver policy (for developing country authors etc)', other: 'Has other fees', sub: 'Subjects', upd: 'Last updated Date', arts: 'Number of Article Records' };
const LAND = { 'Korea, Republic of': 'South Korea', 'Taiwan, Province of China': 'Taiwan', 'Russian Federation': 'Russia', 'Congo, The Democratic Republic of the': 'DR Congo' }, land = (c) => LAND[c] || c.replace(/, .*/, '');
const web = (u) => (/^https?:\/\/[^\s"<>]+$/.test(u) ? u : '');
/** DOAJ's journal list, one compact object per journal. */
export function doaj(text) {
  const seen = new Set(), out = [];
  for (const r of table(text, Object.values(D))) {
    const issn = [issnOf(r[D.p2]), issnOf(r[D.p1])].filter(Boolean); if (!issn.length || !r[D.t].trim() || issn.some((i) => seen.has(i))) continue; issn.forEach((i) => seen.add(i));
    const subs = r[D.sub].split('|').map((s) => s.trim()).filter(Boolean);
    out.push({ issn, name: r[D.t].trim(), url: web(r[D.u]), feeUrl: web(r[D.url]), publisher: r[D.pub].trim(), country: land(r[D.country]), fee: feeCode(r[D.apc], r[D.amt]), waiver: r[D.waive] === 'Yes', other: r[D.other] === 'Yes', weeks: +r[D.weeks] || null,
      english: /\bEnglish\b/.test(r[D.lang]), licence: r[D.lic], subjects: subjectsOf(subs.map((s) => s.split(':').map((x) => x.trim()).join(': '))), updated: r[D.upd].slice(0, 10), articles: +r[D.arts] || 0 });
  }
  return out;
}

/** Later names of the same house, so that its journals are not split over two pages. */
export const RENAMED = { 'Optical Society of America (OSA)': 'Optica Publishing Group', 'Springer Science + Business Media': 'Springer Nature', 'Nature Publishing Group': 'Springer Nature', 'Springer-Verlag': 'Springer Nature' };
/** OpenAPC's payments, summed up per journal and per publisher and year. No single payment or article is kept. */
export function openapc(text, subjectsOf = () => []) {
  const J = new Map(), used = new Set(); let n = 0;
  for (const r of table(text, ['institution', 'period', 'euro', 'is_hybrid', 'publisher', 'journal_full_title', 'issn', 'issn_print', 'issn_electronic', 'issn_l'])) {
    const euro = +r.euro, year = +r.period, issn = [r.issn_l, r.issn_electronic, r.issn_print, r.issn].map(issnOf).filter(Boolean); if (!(euro > 0) || !(year > 2000) || !issn.length) continue;
    n++; used.add(r.institution); let j = J.get(issn[0]); if (!j) J.set(issn[0], (j = { issn: new Set(), rows: [], names: [], by: {} })); issn.forEach((i) => j.issn.add(i)); j.rows.push([year, euro, r.is_hybrid === 'TRUE']); j.names.push([year, r.journal_full_title, r.publisher]); j.by[r.institution] = (j.by[r.institution] || 0) + 1;
  }
  const byYear = (rows) => { const y = {}; for (const [a, e] of rows) (y[a] ||= []).push(e); return y; }, stats = (rows) => Object.fromEntries(Object.entries(byYear(rows)).filter(([, l]) => l.length >= 5).map(([y, l]) => [y, stat(l)]));
  const groups = { publisher: new Map(), subject: new Map() }, put = (m, k, rows) => m.set(k, (m.get(k) || []).concat(rows)), journals = [];
  for (const j of J.values()) {
    const last = Math.max(...j.names.map((x) => x[0])), now = j.names.filter((x) => x[0] === last), most = (k) => { const c = {}; now.forEach((x) => { c[x[k]] = (c[x[k]] || 0) + 1; }); return Object.entries(c).sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1))[0][0]; };
    const publisher = RENAMED[most(2)] || most(2), hybrid = j.rows.filter((r) => r[0] === last && r[2]).length * 2 > now.length, issn = [...j.issn];
    put(groups.publisher, publisher, j.rows); for (const s of subjectsOf(issn)) put(groups.subject, s, j.rows);
    journals.push({ issn, name: most(1), publisher, hybrid, n: j.rows.length, payers: Object.keys(j.by).length, top: Object.entries(j.by).sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1)).slice(0, 3).map((x) => x[0]), from: Math.min(...j.names.map((x) => x[0])), to: last, all: stat(j.rows.map((x) => x[1])), years: stats(j.rows) });
  }
  const g = (m) => Object.fromEntries([...m].map(([k, rows]) => [k, { n: rows.length, years: stats(rows) }]).filter(([, v]) => v.n >= 20));
  return { payments: n, payers: used.size, years: stats([...J.values()].flatMap((j) => j.rows)), journals, publishers: g(groups.publisher), subjects: g(groups.subject) };
}

/** data/archive.tsv: [{issn: [...], said: [[date, code], ...]}] */
export const archive = (tsv) => tsv.split('\n').filter(Boolean).map((l) => { const [a, b] = l.split('\t'); return { issn: a.split(' '), said: b.split(' ').map((x) => { const i = x.indexOf('='); return [x.slice(0, i), x.slice(i + 1)]; }) }; });
export const ARCHIVE_DAYS = ['2015-09-09', '2016-09-07', '2017-02-03', '2018-01-09', '2018-10-08', '2019-12-03', '2020-10-01', '2021-04-30', '2022-03-29', '2023-12-07', '2024-03-28', '2025-09-24', '2026-01-01', '2026-10-27'];

/** What the lists said about one journal, oldest first, only where it changed. */
export const merge = (old, later) => { const out = []; for (const x of [...old, ...later].sort((a, b) => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0))) if (out.at(-1)?.[1] !== x[1]) out.push(x); return out; };

const ORDER = ['USD', 'EUR', 'GBP', 'CHF'];
/** Several currencies are often listed side by side. History needs one: the one from today's price that the lists named longest. */
export function track(said) {
  const stated = said.filter(([, c]) => /^[A-Z]/.test(c)); if (!stated.length) return null;
  const now = amounts(stated.at(-1)[1]), rank = (c) => (ORDER.indexOf(c) + 1 || 9), since = (c) => { let d = stated.at(-1)[0]; for (const [day, code] of [...stated].reverse()) if (amounts(code)[c]) d = day; return d; };
  const held = (c) => stated.filter(([, code]) => amounts(code)[c]).length, cur = Object.keys(now).sort((a, b) => (since(a) < since(b) ? -1 : since(a) > since(b) ? 1 : held(b) - held(a) || rank(a) - rank(b)))[0];
  let pts = stated.filter(([, code]) => amounts(code)[cur]).map(([d, code]) => [d, amounts(code)[cur]]); pts = pts.filter((p, i) => !i || p[1] !== pts[i - 1][1]);
  const odd = pts.map((p, i) => i > 0 && (p[1] > pts[i - 1][1] * 5 || p[1] * 5 < pts[i - 1][1])), cut = odd.lastIndexOf(true);
  const gaps = []; for (const [d, code] of stated) { const open = gaps.at(-1)?.length === 1; if (!amounts(code)[cur] && !open && d > pts[0][0]) gaps.push([d]); else if (amounts(code)[cur] && open) gaps.at(-1).push(d); } // lists that named the price only in another currency
  return { cur, pts, gaps, odd: cut >= 0, sound: pts.slice(Math.max(0, cut)) }; // after a jump of more than five times, a typing error is likelier than a price: only what follows is compared
}
/** The value that held on a day, in the tracked currency; null when the journal was not yet known. */
export const inGap = (t, day) => t.gaps.some(([a, b]) => day >= a && day < b);
export const at = (pts, day) => { let v = null; for (const [d, x] of pts) if (d <= day) v = x; return v; };

/** What changed between two lists. */
export function change(before, after) {
  if (before === after || /^[?-]/.test(before) || /^[?-]/.test(after)) return null;
  if (before === '0') return { kind: 'starts' }; if (after === '0') return { kind: 'stops' };
  const a = amounts(before), b = amounts(after), c = Object.keys(b).filter((x) => a[x]).sort((x, y) => (ORDER.indexOf(x) + 1 || 9) - (ORDER.indexOf(y) + 1 || 9)), cur = c.find((x) => a[x] !== b[x]);
  if (!c.length) return { kind: 'currency' }; if (!cur) return null; // only another currency was added or dropped
  const share = b[cur] / a[cur] - 1; return { kind: share > 4 || share < -0.8 ? 'odd' : share > 0 ? 'up' : 'down', cur, from: a[cur], to: b[cur], share };
}
/** In US dollars at the European Central Bank's rates (units per euro), or null for currencies it does not quote. */
export const usd = (code, rates) => { const a = amounts(code); if (a.USD) return a.USD; for (const c of ['EUR', 'GBP', 'CHF', ...Object.keys(a)]) { const r = c === 'EUR' ? 1 : rates[c]; if (a[c] && r) return Math.round((a[c] / r) * rates.USD); } return null; };
export const ecb = (xml) => ({ day: xml.match(/time='(\d{4}-\d\d-\d\d)'/)[1], rates: Object.fromEntries([...xml.matchAll(/currency='([A-Z]{3})' rate='([\d.]+)'/g)].map((m) => [m[1], +m[2]])) });
