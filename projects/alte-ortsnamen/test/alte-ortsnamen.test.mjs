import test from 'node:test'; import assert from 'node:assert/strict';
import { german } from '../lead.mjs'; import { easy, lazy, bare, km, way } from '../model.mjs'; import { finder, lines } from '../match.mjs'; import { places, inRegion, nearText, round, late } from '../places.mjs'; import { sheet, shown } from '../map.mjs';
const N = (t) => german(t).names.map((x) => `${x.name}|${x.from}|${x.to}${x.old ? '|old' : ''}`);

test('first sentences of real articles give the old names with their years', () => {
  assert.deepEqual(N("'''Zabrze''' [{{IPA|ˈzabʒɛ}}] (von 1915 bis 1945 ''Hindenburg O.S.'') ist eine [[Oberschlesien|oberschlesische]] [[Großstadt]]"), ['Hindenburg O.S.|1915|1945']);
  assert.deepEqual(N("'''Szczytno''' [{{IPA|ˈʃʧɨtnɔ}}] (deutsch ''Ortelsburg'') ist eine Kreisstadt im Süden"), ['Ortelsburg||']);
  assert.deepEqual(N("'''Jeleniowo''' ({{DeS|'''Jellinowen''', 1938 bis 1945 '''Gellen (Ostpr.)'''}}) ist ein Dorf in der [[Polen|polnischen]] [[Woiwodschaft Ermland-Masuren]]").map((x) => x.replace(/ \(.*?\)/, '')), ['Jellinowen||', 'Gellen|1938|1945']);
});
test('names in other languages are left alone', () => {
  const l = N("'''Hermannstadt''' ({{roS}} '''Sibiu''' {{IPA|si'biu}}, {{laS|Cibinium}}, {{huS|Nagyszeben}}) ist eine Stadt in [[Rumänien]]"); assert.ok(!l.some((x) => /Cibinium|Nagyszeben/.test(x)), l.join());
});
test('spellings', () => {
  assert.equal(easy('Königsberg i. Pr.'), 'koenigsberg i pr'); assert.equal(lazy('Königsberg'), 'konigsberg'); assert.equal(easy('Straßburg'), 'strassburg'); assert.equal(easy('Świętochłowice'), 'swietochlowice');
  assert.equal(bare('Beuthen O.S.'), 'beuthen'); assert.equal(bare('Gellen (Ostpr.)'), 'gellen'); assert.equal(bare('Neustadt an der Tafelfichte'), 'neustadt'); assert.equal(bare('Birkenau b. Tost'), 'birkenau'); assert.equal(bare('Bad Altheide'), 'bad altheide'); assert.equal(bare('Marienwerder'), 'marienwerder');
});
test('distance and direction', () => {
  const a = { lat: 53.7838, lon: 20.4927 }, b = { lat: 53.5628, lon: 20.985 }; assert.ok(Math.abs(km(a, b) - 40.7) < 1); assert.equal(way(b, a)[0], 'südöstlich'); assert.equal(way(a, b)[1], 'northwest');
});
const { all, by } = places(new URL('../data/orte.tsv.gz', import.meta.url)), one = (today, cc = 'PL') => all.filter((p) => p.today === today && p.cc === cc).sort((a, b) => b.pop - a.pop)[0];
test('the collection knows what every atlas knows', () => {
  for (const [old, now, cc] of [['Allenstein', 'Olsztyn', 'PL'], ['Breslau', 'Wrocław', 'PL'], ['Danzig', 'Gdańsk', 'PL'], ['Stettin', 'Szczecin', 'PL'], ['Königsberg', 'Kaliningrad', 'RU'], ['Tilsit', 'Sowetsk', 'RU'], ['Memel', 'Klaipėda', 'LT'], ['Reichenberg', 'Liberec', 'CZ'], ['Eger', 'Cheb', 'CZ'], ['Karlsbad', 'Karlovy Vary', 'CZ'], ['Pressburg', 'Bratislava', 'SK'], ['Ödenburg', 'Sopron', 'HU'], ['Laibach', 'Ljubljana', 'SI'], ['Kronstadt', 'Brașov', 'RO'], ['Lemberg', 'Lwiw', 'UA'], ['Reval', 'Tallinn', 'EE'], ['Straßburg', 'Strasbourg', 'FR'], ['Tondern', 'Tønder', 'DK'], ['Meran', 'Merano', 'IT'], ['Gnesen', 'Gniezno', 'PL'], ['Marienburg', 'Malbork', 'PL'], ['Iglau', 'Jihlava', 'CZ'], ['Mährisch Ostrau', 'Ostrava', 'CZ'], ['Insterburg', 'Tschernjachowsk', 'RU'], ['Cilli', 'Celje', 'SI'], ['Schäßburg', 'Sighișoara', 'RO'], ['Windau', 'Ventspils', 'LV'], ['Hagenau', 'Haguenau', 'FR'], ['Sankt Vith', 'Saint-Vith', 'BE']]) assert.ok(one(now, cc)?.names.some((x) => x.n === old), `${old} = ${now}`);
  assert.equal(new Set(all.map((p) => p.list?.slug)).has(undefined), false, 'every place is in a list'); assert.ok(by.get('neudorf').length > 30);
});
test('names given between 1933 and 1945 are marked', () => { const p = one('Jeleniowo'); assert.ok(p.names.some((x) => x.n.startsWith('Gellen') && late(x))); assert.equal(p.name, 'Jellinowen'); assert.equal(late(one('Zabrze').names[0]), false); });
test('sentences', () => { assert.equal(inRegion(one('Olsztyn')), 'in der polnischen Woiwodschaft Ermland-Masuren'); assert.equal(inRegion(one('Praha', 'CZ'), 1), 'in Prague'); assert.match(nearText(one('Jeleniowo')), /^\d+ km nordöstlich von Ortelsburg \(Szczytno\)$/); assert.equal(round(169793), 170000); assert.equal(round(1234), 1200); });
const find = finder(all.map((p) => ({ ...p, names: p.names.map((x) => x.n), district: p.dist })));
test('names as people write them', () => {
  for (const [q, now, sure] of [['Gellen, Kr. Ortelsburg, Ostpreußen', 'Jeleniowo', true], ['Koenigsberg i. Pr.', 'Kaliningrad', true], ['Konigsberg', 'Kaliningrad', true], ['Hindenburg', 'Zabrze', true], ['Schönwald, Kr. Gleiwitz', 'Bojków', true], ['Allenstien, Ostpreußen', 'Olsztyn', false], ['Breslau, Preussen', 'Wrocław', true], ['Colmar, Elsass', 'Colmar', true], ['Schönwald Kreis Gleiwitz', 'Bojków', true], ['Krummau Böhmen', 'Český Krumlov', true], ['Neudorf Kreis Oppeln', 'Polska Nowa Wieś', false], ['Neustadt Oberschlesien', 'Prudnik', true], ['Pr. Holland', 'Pasłęk', true], ['Mähr. Ostrau', 'Ostrava', true], ['Deutsch Krone', 'Wałcz', true]]) { const r = find(q); assert.equal(r.hits[0]?.today, now, q); assert.equal(r.sure, sure, q); }
  const n = find('Neudorf'); assert.equal(n.sure, false); assert.ok(n.total > 30); assert.equal(find('Xyzdorf').hits.length, 0); assert.equal(find('').hits.length, 0);
});
test('family tree files', () => {
  const g = '0 HEAD\r\n1 CHAR UTF-8\r\n0 @I1@ INDI\r\n1 BIRT\r\n2 DATE 3 MAR 1881\r\n2 PLAC Neudorf, Kreis Oppeln\r\n1 DEAT\r\n2 PLAC Breslau\r\n0 @I2@ INDI\r\n1 BIRT\r\n2 PLAC Breslau\r\n0 TRLR';
  assert.deepEqual(lines(g), [{ text: 'Neudorf, Kreis Oppeln', n: 1 }, { text: 'Breslau', n: 2 }]); assert.deepEqual(lines('Breslau\n\n Stolp \n'), [{ text: 'Breslau', n: 1 }, { text: 'Stolp', n: 1 }]);
});
test('the overview map holds all but a few places in the east of Ukraine', () => { const off = all.filter((p) => !shown(p)); assert.ok(off.length < 12 && off.every((p) => p.cc === 'UA'), off.map((p) => p.today).join()); });
test('the map keeps labels apart and escapes names', () => { const p = one('Olsztyn'), s = sheet({ ...p, name: 'A<b' }, all.filter((q) => q !== p && km(p, q) < 30), () => ''); assert.ok(s.includes('A&lt;b')); assert.ok((s.match(/<g>/g) || []).length > 8); });
