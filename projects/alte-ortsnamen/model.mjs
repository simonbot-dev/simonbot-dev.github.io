// Small helpers, tested in test/. The page for lists and family trees loads this file and match.mjs as they are.
export const plain = (s) => s.replace(/\[\[(?:[^\]|]*\|)?([^\]]*)\]\]/g, '$1').replace(/&nbsp;/g, ' ').replace(/<[^>]*>/g, '').replace(/'{2,}/g, '').replace(/\s+/g, ' ').trim();
/** For searching: no accents, ae for ä, ss for ß, no hyphens. Königsberg i. Pr. = koenigsberg i pr */
export const easy = (s) => s.toLowerCase().replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/ß/g, 'ss').replace(/ł/g, 'l').replace(/đ/g, 'd').replace(/ø/g, 'o').replace(/å/g, 'a').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[.,()'’„“"]/g, ' ').replace(/[-–/]/g, ' ').replace(/\s+/g, ' ').trim();
/** Second key without the e of umlauts, so that "Konigsberg" typed without dots finds Königsberg too. */
export const lazy = (s) => easy(s.replace(/[äÄ]/g, 'a').replace(/[öÖ]/g, 'o').replace(/[üÜ]/g, 'u'));
/** The name without what was only added to tell places apart: "Gellen (Ostpr.)", "Hindenburg O.S.", "Neustadt a. d. Tafelfichte", "Birkenau b. Tost" */
export const bare = (s) => easy(s.replace(/\([^)]*\)/g, ' ').replace(/ (?:[OoWw]\. ?[SsPp]\.?|O\/S|i\. ?\S.*|in (?!der).*|a\. ?(?:d\. ?)?\S.*|an der .*|am .*|b\. .*|bei .*|ob .*|auf der .*|Ostpr\.?|Westpr\.?|Schles\.?|Pom\.?|Kr\. .*)$/, ''));
export const km = (a, b) => { const r = Math.PI / 180, x = (b.lon - a.lon) * Math.cos((a.lat + b.lat) / 2 * r), y = b.lat - a.lat; return Math.sqrt(x * x + y * y) * 111.2; };
export const WAY = [['nördlich', 'north'], ['nordöstlich', 'northeast'], ['östlich', 'east'], ['südöstlich', 'southeast'], ['südlich', 'south'], ['südwestlich', 'southwest'], ['westlich', 'west'], ['nordwestlich', 'northwest']];
/** Where a lies as seen from b. */
export const way = (a, b) => { const r = Math.PI / 180, x = (a.lon - b.lon) * Math.cos(b.lat * r), y = a.lat - b.lat; return WAY[Math.round(((Math.atan2(x, y) / r + 360) % 360) / 45) % 8]; };
