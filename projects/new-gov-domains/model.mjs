// Turns the log into one record per address and the numbers the pages talk about. No text, no HTML.
import { federal } from './core.mjs';

export const STATES = { AL: 'Alabama', AK: 'Alaska', AZ: 'Arizona', AR: 'Arkansas', CA: 'California', CO: 'Colorado', CT: 'Connecticut', DE: 'Delaware', FL: 'Florida', GA: 'Georgia', HI: 'Hawaii', ID: 'Idaho', IL: 'Illinois', IN: 'Indiana', IA: 'Iowa', KS: 'Kansas', KY: 'Kentucky', LA: 'Louisiana', ME: 'Maine', MD: 'Maryland', MA: 'Massachusetts', MI: 'Michigan', MN: 'Minnesota', MS: 'Mississippi', MO: 'Missouri', MT: 'Montana', NE: 'Nebraska', NV: 'Nevada', NH: 'New Hampshire', NJ: 'New Jersey', NM: 'New Mexico', NY: 'New York', NC: 'North Carolina', ND: 'North Dakota', OH: 'Ohio', OK: 'Oklahoma', OR: 'Oregon', PA: 'Pennsylvania', RI: 'Rhode Island', SC: 'South Carolina', SD: 'South Dakota', TN: 'Tennessee', TX: 'Texas', UT: 'Utah', VT: 'Vermont', VA: 'Virginia', WA: 'Washington', WV: 'West Virginia', WI: 'Wisconsin', WY: 'Wyoming', DC: 'District of Columbia', PR: 'Puerto Rico', VI: 'U.S. Virgin Islands', GU: 'Guam', AS: 'American Samoa', MP: 'Northern Mariana Islands' };

/** Two wordings of the same owner? "Federal Reserve Board of Governors" and "Board of Governors of the Federal Reserve" are, "Department of State" and "Department of the Treasury" are not. */
export const same = (a, b) => {
  const t = (s) => new Set(s.toLowerCase().replace(/&/g, ' and ').replace(/\bu\.? ?s\.?(?=\W|$)/g, ' ').replace(/[^a-z0-9]+/g, ' ').split(' ').filter((x) => x && !['the', 'of', 'for', 'and', 'united', 'states', 'department', 'office', 'agency'].includes(x)));
  const x = t(a), y = t(b), [s, l] = x.size <= y.size ? [x, y] : [y, x]; return s.size > 0 && [...s].every((w) => l.has(w));
};
const dayNo = (d) => Date.parse(`${d}T00:00:00Z`) / 864e5;
export const daysBetween = (a, b) => dayNo(b) - dayNo(a);

/** Records: {name, kind, org, sub, city, state, first, before, start, gone, moves, breaks}
 *  first: first version with the address, before: the version just before it, start: it was on the very first list we have.
 *  gone: first version without it, if it is off the list now. breaks: [[gone, back]] for absences of more than two weeks. moves: [[day, old owner, new owner]]. */
export function model(log) {
  const all = new Map(), versions = []; let prev = null, day = null;
  for (const [d, op, n, ...a] of log) {
    if (op === '@') { prev = day; day = d; versions.push([d, Number(n)]); continue; }
    let r = all.get(n);
    if (op === '-') { r.gone = d; r.seen = prev; continue; }
    const [kind, org = '', sub = '', city = '', state = ''] = a;
    if (op === '+') {
      if (!r) all.set(n, r = { name: n, first: d, before: prev, start: !prev, moves: [], breaks: [] });
      else { if (daysBetween(r.gone, d) > 14) r.breaks.push([r.gone, d]); r.gone = null; }
    } else if (op === '=' && r.org && org && !same(r.org, org)) r.moves.push([d, r.org, org]);
    Object.assign(r, { kind, org, sub, city, state });
  }
  return { all: [...all.values()], by: all, versions, day, start: versions[0][0] };
}
/** Number of addresses on the list at the end of each year or month, by kind. */
export function growth(m, unit = 4) {
  const out = new Map();
  for (const [d] of m.versions) out.set(d.slice(0, unit), d);
  return [...out].map(([label, d]) => { const c = {}; let n = 0; for (const r of m.all) if (r.first <= d && (!r.gone || r.gone > d) && !r.breaks.some(([g, b]) => g <= d && b > d)) { n++; c[r.kind] = (c[r.kind] || 0) + 1; } return { label, day: d, n, c }; });
}
/** Names that look alike: the same beginning, or one whole name inside the other. For "see also". */
export function alike(name, list) {
  const b = name.replace(/\.gov$/, ''), hits = [];
  for (const o of list) { if (o.name === name) continue; const c = o.name.replace(/\.gov$/, ''); let k = 0; while (k < b.length && k < c.length && b[k] === c[k]) k++;
    const short = b.length < c.length ? b : c, long = short === b ? c : b, inside = short.length >= 6 && long.includes(short) ? short.length : 0, best = Math.max(k >= 5 && k >= short.length * 0.6 ? k : 0, inside);
    if (best) hits.push([best / long.length, o]); }
  return hits.sort((a, b) => b[0] - a[0] || (a[1].name < b[1].name ? -1 : 1)).map((x) => x[1]);
}
export { federal };
