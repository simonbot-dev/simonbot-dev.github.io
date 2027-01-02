// Finds the place behind an old name as people write it in lists and family trees: "Gellen, Kr. Ortelsburg, Ostpreußen". Runs in the browser, in the tests and for AI assistants.
import { easy, lazy, bare, km } from './model.js?db193a84';
import { EINST } from './laender.js?db193a84';
/** list: [{ names: [..], today, cc, region: 'PL.85', district, lat, lon, pop }] */
export function finder(list) {
  const exact = new Map(), loose = new Map(), add = (m, k, i) => { if (k.length > 1) { const l = m.get(k); if (!l) m.set(k, [i]); else if (!l.includes(i)) l.push(i); } };
  list.forEach((p, i) => { for (const n of p.names) { add(exact, easy(n), i); add(loose, lazy(n), i); add(loose, bare(n), i); } add(exact, easy(p.today), i); add(loose, lazy(p.today), i); });
  const near = (a, b) => { // one letter more, less, different or two swapped
    if (a === b) return true; if (Math.abs(a.length - b.length) > 1) return false; let i = 0; while (a[i] === b[i] && i < a.length) i++; const x = a.slice(i), y = b.slice(i);
    return x.slice(1) === y || x === y.slice(1) || x.slice(1) === y.slice(1) || (x[0] === y[1] && x[1] === y[0] && x.slice(2) === y.slice(2)); };
  const look = (name) => { for (const [m, k, how] of [[exact, easy(name), 'exact'], [loose, lazy(name), 'exact'], [loose, bare(name), 'exact'], [exact, bare(name), 'exact']]) if (m.has(k)) return [m.get(k), how]; return [[], '']; };
  // as old records shorten it: "Pr. Holland", "Gr. Strehlitz", "Mähr. Ostrau"
  const SHORT = { pr: 'Preußisch', dt: 'Deutsch', dtsch: 'Deutsch', gr: 'Groß', kl: 'Klein', nd: 'Nieder', ndr: 'Nieder', ob: 'Ober', poln: 'Polnisch', 'mähr': 'Mährisch', 'böhm': 'Böhmisch', ung: 'Ungarisch', wind: 'Windisch' };
  const long = (name) => name.replace(/^(\p{L}+)\.\s*(?=\p{L})/u, (m, a) => (SHORT[a.toLowerCase()] ? `${SHORT[a.toLowerCase()]} ` : m));
  const every = (name) => [...new Set([[exact, easy(name)], [loose, lazy(name)], [loose, bare(name)]].flatMap(([m, k]) => m.get(k) || []))];
  const close = (name) => { const k = easy(name), out = new Set(); if (k.length < 5) return []; for (const [x, l] of exact) if (x[0] === k[0] && near(x, k)) for (const i of l) out.add(i); return [...out]; };
  // "Neudorf Kreis Oppeln", "Krummau Böhmen", typed without the comma: the name in front, the county or province behind it
  const COUNTY = /^(?:im |in |der |dem )*(?:Kreis|Krs?\.?|Landkreis|Lkr\.?|Bezirk|Bez\.?|Amt|Kirchspiel|Ksp\.?|County|district|bei|b\.|near)[ :]+\p{L}/iu;
  const cut = (name) => { const w = name.split(/\s+/); for (let i = w.length - 1; i > 0; i--) { const tail = w.slice(i).join(' '), head = w.slice(0, i).join(' ').replace(/(?:\s+(?:im|in|der|dem))+$/i, ''); if (COUNTY.test(tail) || EINST.some(([re]) => re.test(w[i]))) if (look(head)[0].length) return head; } return ''; };
  return function find(text, limit = 5) {
    const parts = String(text).split(/[,;|]/).map((s) => s.trim()).filter(Boolean); if (!parts.length) return { hits: [], how: '', sure: false, name: '' };
    let name = parts[0].replace(/^(?:in|bei|aus|near|of)\s+/i, ''); const inside = [...parts[0].matchAll(/\(([^)]*)\)/g)].map((m) => m[1]), rest = [...inside, ...parts.slice(1), parts[0]].join(', ');
    // apart: county or province stand beside the name, not in it
    let [ids, how] = look(name), apart = parts.length > 1 || inside.length > 0; if (!ids.length) [ids, how] = look(parts[0].replace(/\([^)]*\)/g, ' ')); if (!ids.length && long(name) !== name) { name = long(name); [ids, how] = look(name); } if (!ids.length) { const head = cut(name); if (head) { name = head; [ids, how] = look(head); apart = true; } } if (!ids.length) { ids = close(name); how = ids.length ? 'similar' : ''; }
    const kreis = (rest.match(/(?:Kreis|Krs?\.?|Landkreis|Lkr\.?|Bezirk|Bez\.?|Amt|Kirchspiel|Ksp\.?|County|district)[ :]+([\p{L}. -]{3,30})/iu) || rest.match(/ (?:bei|b\.|near) +([\p{L}. -]{3,30})/iu))?.[1].trim(), at = kreis && look(kreis)[0].map((i) => list[i]).sort((a, b) => b.pop - a.pop)[0];
    const lands = EINST.filter(([re]) => re.test(rest)).map(([, l]) => l), k = easy(name);
    if (how === 'exact' && apart && (at || lands.length)) ids = every(name); // "Neustadt, Oberschlesien" also means the place listed as "Neustadt O.S."
    const near = (p) => (at ? km(p, at) : 0), rated = ids.map((i) => { const p = list[i], d = near(p), land = lands.length && lands.some((l) => l.includes(p.region) || l.includes(p.region.slice(0, 2))); let s = Math.log10(p.pop + 10) / 10; if (land) s += 2 + (lands[0].includes(p.region) ? 1 : 0); if (at) s += d < 45 ? 3 - d / 15 : -1; if (p.names.some((n) => easy(n) === k)) s += 0.3; return { p, s, d, fits: at ? d < 45 : land }; }).sort((a, b) => b.s - a.s);
    // with a county or province, only what fits it; without, all of them
    const told = at || lands.length, use = rated.some((r) => r.fits) ? rated.filter((r) => r.fits) : rated, [x, y] = use;
    // clear: the only one in this collection that fits, or by far the closest to the county seat, or a city against villages
    const sure = how === 'exact' && !!x && (told && !x.fits ? false : at ? x.d < (ids.length > 1 ? 13 : 30) && (!y || y.d > 2 * x.d + 12) : !y || (!told && x.p.pop > 30000 && x.p.pop > 20 * y.p.pop));
    return { hits: use.slice(0, limit).map((r) => r.p), total: use.length, how, sure, name };
  };
}
/** Place lines out of a family tree file (GEDCOM), each once with how often it occurs; otherwise simply one place per line. */
export function lines(text) {
  const ged = /^\s*0 +HEAD/m.test(text.slice(0, 400)) || /^\s*\d+ +PLAC /m.test(text), m = new Map();
  for (const l of text.split(/\r?\n/)) { const x = ged ? l.match(/^\s*\d+ +PLAC +(.+)/)?.[1] : l; const t = x?.trim(); if (t) m.set(t, (m.get(t) || 0) + 1); }
  return [...m].map(([text, n]) => ({ text, n }));
}
