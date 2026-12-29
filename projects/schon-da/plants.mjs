// What people ask about plants, and which plant and phase in the weather service's books answers it.
// [slug, plant id, phase id, plant, statement ("... ab dem 3. Mai"), short live form ("blüht der Flieder"), group, question for the title]
// Group: bluete, laub, reif, feld. The number in `live` is the plant's id in the daily reports, where it has another one there.
const P = `
haselbluete|113|5|Hasel|Die Hasel blüht|blüht die Hasel|bluete|Wann blüht die Hasel?
schneegloeckchen|127|5|Schneeglöckchen|Schneeglöckchen blühen|blühen Schneeglöckchen|bluete|Wann blühen Schneeglöckchen?
erlenbluete|128|5|Erle|Die Schwarz-Erle blüht|blüht die Erle|bluete|Wann blüht die Erle?|139
huflattich|116|5|Huflattich|Huflattich blüht|blüht der Huflattich|bluete|Wann blüht Huflattich?
kornelkirsche|119|5|Kornelkirsche|Die Kornelkirsche blüht|blüht die Kornelkirsche|bluete|Wann blüht die Kornelkirsche?
weidenkaetzchen|124|5|Sal-Weide|Weidenkätzchen blühen|blühen die Weidenkätzchen|bluete|Wann blühen Weidenkätzchen?
forsythie|109|5|Forsythie|Forsythien blühen|blühen die Forsythien|bluete|Wann blüht die Forsythie?
buschwindroeschen|102|5|Buschwindröschen|Buschwindröschen blühen|blühen Buschwindröschen|bluete|Wann blühen Buschwindröschen?
schlehenbluete|125|5|Schlehe|Die Schlehe blüht|blüht die Schlehe|bluete|Wann blüht die Schlehe?
ahornbluete|131|5|Spitz-Ahorn|Der Spitz-Ahorn blüht|blüht der Ahorn|bluete|Wann blüht der Ahorn?
birkenbluete|112|5|Birke|Die Birke blüht|blüht die Birke|bluete|Wann blüht die Birke?
loewenzahn|120|5|Löwenzahn|Löwenzahn blüht|blüht der Löwenzahn|bluete|Wann blüht Löwenzahn?
kirschbluete|330+331+332|5|Süßkirsche|Süßkirschen blühen|blühen die Kirschbäume|bluete|Wann ist Kirschblüte?|330
birnenbluete|320+321+322|5|Birne|Birnbäume blühen|blühen die Birnbäume|bluete|Wann blühen Birnbäume?
apfelbluete|310+311+313|5|Apfel|Apfelbäume blühen|blühen die Apfelbäume|bluete|Wann ist Apfelblüte?|310
rapsbluete|205|5|Raps|Raps blüht|blüht der Raps|bluete|Wann blüht der Raps?
fliederbluete|108|5|Flieder|Flieder blüht|blüht der Flieder|bluete|Wann blüht der Flieder?
kastanienbluete|122|5|Rosskastanie|Kastanien blühen|blühen die Kastanien|bluete|Wann blühen die Kastanien?
eberesche|103|5|Eberesche|Die Eberesche blüht|blüht die Eberesche|bluete|Wann blüht die Eberesche?
weissdorn|138|5|Weißdorn|Weißdorn blüht|blüht der Weißdorn|bluete|Wann blüht der Weißdorn?
graeserbluete|135|6|Wiesen-Fuchsschwanz|Der Wiesen-Fuchsschwanz, eines der ersten Gräser, steht in voller Blüte|steht der Wiesen-Fuchsschwanz in voller Blüte|bluete|Wann blühen die ersten Gräser?
robinienbluete|121|5|Robinie|Robinien blühen|blühen die Robinien|bluete|Wann blüht die Robinie?
holunderbluete|129|5|Schwarzer Holunder|Holunder blüht|blüht der Holunder|bluete|Wann blüht der Holunder?
heckenrose|117|5|Hunds-Rose|Heckenrosen blühen|blühen die Heckenrosen|bluete|Wann blühen Heckenrosen?
lindenbluete|130|5|Sommer-Linde|Die Sommer-Linde blüht|blüht die Sommer-Linde|bluete|Wann blüht die Linde?
sonnenblumen|209|5|Sonnenblume|Sonnenblumen blühen auf den Feldern|blühen die Sonnenblumen|bluete|Wann blühen Sonnenblumen?
beifuss|101|5|Beifuß|Beifuß blüht|blüht der Beifuß|bluete|Wann blüht Beifuß?
heidebluete|114|5|Heidekraut|Die Heide blüht|blüht die Heide|bluete|Wann blüht die Heide?
herbstzeitlose|115|5|Herbstzeitlose|Herbstzeitlosen blühen|blühen die Herbstzeitlosen|bluete|Wann blühen Herbstzeitlosen?
stachelbeere-blaetter|350|4|Stachelbeere|Stachelbeeren treiben die ersten Blätter|haben Stachelbeeren erste Blätter|laub|Wann treiben die ersten Sträucher aus?
birke-gruen|112|4|Birke|Birken werden grün|sind die Birken grün|laub|Wann werden die Birken grün?
kastanie-gruen|122|4|Rosskastanie|Kastanien treiben Blätter|haben die Kastanien Blätter|laub|Wann werden Kastanien grün?
buche-gruen|123|4|Rotbuche|Buchen werden grün|sind die Buchen grün|laub|Wann werden die Buchen grün?
eiche-gruen|132|4|Stiel-Eiche|Eichen treiben Blätter|haben die Eichen Blätter|laub|Wann bekommen Eichen Blätter?
esche-gruen|104|4|Esche|Eschen treiben Blätter|haben die Eschen Blätter|laub|Wann bekommt die Esche Blätter?
laubfaerbung-kastanie|122|31|Rosskastanie|Kastanien verfärben sich|färben sich die Kastanien|laub|Wann verfärben sich Kastanien?
laubfaerbung-birke|112|31|Birke|Birken werden gelb|färben sich die Birken|laub|Wann werden Birken gelb?
laubfaerbung-buche|123|31|Rotbuche|Buchen verfärben sich|färben sich die Buchen|laub|Wann verfärben sich Buchen?
laubfaerbung-eiche|132|31|Stiel-Eiche|Eichen verfärben sich|färben sich die Eichen|laub|Wann verfärben sich Eichen?
laerche-gold|105|63|Lärche|Lärchen werden goldgelb|färben sich die Lärchen|laub|Wann werden Lärchen gelb?
blattfall-kastanie|122|32|Rosskastanie|Kastanien verlieren ihr Laub|fällt das Laub der Kastanien|laub|Wann verlieren Kastanien ihr Laub?
blattfall-buche|123|32|Rotbuche|Buchen verlieren ihr Laub|fällt das Laub der Buchen|laub|Wann verlieren Buchen ihr Laub?
blattfall-eiche|132|32|Stiel-Eiche|Eichen verlieren ihr Laub|fällt das Laub der Eichen|laub|Wann verlieren Eichen ihr Laub?
kirschen-reif|331|29|Süßkirsche, frühe Sorten|Die ersten Süßkirschen sind pflückreif|sind frühe Süßkirschen reif|reif|Wann sind Kirschen reif?
kirschen-spaet|332|29|Süßkirsche, späte Sorten|Späte Süßkirschen sind pflückreif|sind späte Süßkirschen reif|reif|Wann sind späte Kirschen reif?
sauerkirschen-reif|340|29|Sauerkirsche|Sauerkirschen sind pflückreif|sind Sauerkirschen reif|reif|Wann sind Sauerkirschen reif?
johannisbeeren-reif|360|29|Rote Johannisbeere|Rote Johannisbeeren sind pflückreif|sind rote Johannisbeeren reif|reif|Wann sind Johannisbeeren reif?
stachelbeeren-reif|350|29|Stachelbeere|Stachelbeeren sind pflückreif|sind Stachelbeeren reif|reif|Wann sind Stachelbeeren reif?
fruehe-aepfel|311|29|Apfel, frühe Sorten|Frühe Äpfel wie der Klarapfel sind pflückreif|sind frühe Äpfel reif|reif|Wann sind die ersten Äpfel reif?|310
spaete-aepfel|313|29|Apfel, späte Sorten|Späte Äpfel sind pflückreif|sind späte Äpfel reif|reif|Wann sind späte Äpfel reif?
birnen-reif|321|29|Birne, frühe Sorten|Frühe Birnen sind pflückreif|sind frühe Birnen reif|reif|Wann sind Birnen reif?
vogelbeeren|103|62|Eberesche|Vogelbeeren sind rot|sind die Vogelbeeren rot|reif|Wann werden Vogelbeeren rot?
holunderbeeren|129|62|Schwarzer Holunder|Holunderbeeren sind schwarz|sind Holunderbeeren schwarz|reif|Wann werden Holunderbeeren schwarz?
hagebutten|117|62|Hunds-Rose|Hagebutten sind rot|sind die Hagebutten rot|reif|Wann werden Hagebutten rot?
kastanien-fallen|122|62|Rosskastanie|Die ersten Kastanien fallen reif vom Baum|fallen die Kastanien|reif|Wann fallen die Kastanien?
eicheln|132|62|Stiel-Eiche|Die ersten Eicheln fallen reif vom Baum|fallen die Eicheln|reif|Wann fallen die Eicheln?
gersten-ernte|204|24|Wintergerste|Wintergerste wird geerntet|wird Wintergerste geerntet|feld|Wann wird Gerste geerntet?
raps-ernte|205|24|Raps|Raps wird geerntet|wird Raps geerntet|feld|Wann wird Raps geerntet?
roggen-ernte|203|24|Winterroggen|Winterroggen wird geerntet|wird Roggen geerntet|feld|Wann wird Roggen geerntet?
weizen-ernte|202|24|Winterweizen|Winterweizen wird geerntet|wird Weizen geerntet|feld|Wann wird Weizen geerntet?
hafer-ernte|208|24|Hafer|Hafer wird geerntet|wird Hafer geerntet|feld|Wann wird Hafer geerntet?
mais-ernte|215|24|Mais|Mais wird geerntet|wird Mais geerntet|feld|Wann wird Mais geerntet?|210/39
rueben-ernte|253|24|Zuckerrübe|Zuckerrüben werden geerntet|werden Zuckerrüben geerntet|feld|Wann werden Zuckerrüben geerntet?|250
heuernte|201|25|Wiese|Der erste Schnitt für Heu beginnt|wird das erste Heu gemacht|feld|Wann ist Heuernte?
wiesen-gruen|201|1|Wiese|Wiesen werden wieder grün|werden die Wiesen grün|feld|Wann werden die Wiesen grün?`;
/** Short names for the curves. */
const TAGS = Object.fromEntries('stachelbeere-blaetter Erste Sträucher grün|birke-gruen Birken grün|kastanie-gruen Kastanien grün|buche-gruen Buchen grün|eiche-gruen Eichen grün|esche-gruen Eschen grün|laubfaerbung-kastanie Kastanien bunt|laubfaerbung-birke Birken gelb|laubfaerbung-buche Buchen bunt|laubfaerbung-eiche Eichen bunt|laerche-gold Lärchen gelb|blattfall-kastanie Kastanien kahl|blattfall-buche Buchen kahl|blattfall-eiche Eichen kahl|kirschen-reif Kirschen reif|kirschen-spaet Späte Kirschen reif|sauerkirschen-reif Sauerkirschen reif|johannisbeeren-reif Johannisbeeren reif|stachelbeeren-reif Stachelbeeren reif|fruehe-aepfel Frühe Äpfel reif|spaete-aepfel Späte Äpfel reif|birnen-reif Frühe Birnen reif|vogelbeeren Vogelbeeren rot|holunderbeeren Holunderbeeren|hagebutten Hagebutten rot|kastanien-fallen Kastanien fallen|eicheln Eicheln fallen|gersten-ernte Gerstenernte|raps-ernte Rapsernte|roggen-ernte Roggenernte|weizen-ernte Weizenernte|hafer-ernte Haferernte|mais-ernte Maisernte|rueben-ernte Rübenernte|heuernte Heuernte|wiesen-gruen Wiesen grün|haselbluete Haselblüte|erlenbluete Erlenblüte|schlehenbluete Schlehenblüte|ahornbluete Ahornblüte|birkenbluete Birkenblüte|kirschbluete Kirschblüte|birnenbluete Birnenblüte|apfelbluete Apfelblüte|rapsbluete Rapsblüte|fliederbluete Flieder|kastanienbluete Kastanienblüte|eberesche Eberesche|graeserbluete Erste Gräser|robinienbluete Robinienblüte|holunderbluete Holunderblüte|heckenrose Heckenrosen|lindenbluete Lindenblüte|weidenkaetzchen Weidenkätzchen|sonnenblumen Sonnenblumen|heidebluete Heideblüte|herbstzeitlose Herbstzeitlosen'.split('|').map((x) => [x.slice(0, x.indexOf(' ')), x.slice(x.indexOf(' ') + 1)]));
export const PLANTS = P.trim().split('\n').map((l) => { const [slug, o, p, name, says, live, group, q, daily] = l.split('|'), ids = o.split('+'); return { slug, tag: TAGS[slug] || name, keys: ids.map((x) => `${x}/${p}`), net: daily?.includes('/') ? daily : `${daily || ids[0]}/${p}`, plant: ids[0], phase: Number(p), name, says, live, group, q }; });
/** Full bloom and end of bloom, for the trees people travel to. */
export const MORE = { kirschbluete: { full: ['330/6', '331/6', '332/6'], end: ['330/7', '331/7', '332/7'] }, apfelbluete: { full: ['310/6', '311/6', '313/6'], end: ['310/7', '311/7', '313/7'] }, birnenbluete: { full: ['320/6', '321/6', '322/6'], end: ['320/7', '321/7', '322/7'] } };
export const WANT = new Set([...PLANTS.flatMap((x) => x.keys), ...Object.values(MORE).flatMap((m) => [...m.full, ...m.end])]), WANT_DAILY = new Set(PLANTS.map((x) => x.net));
/** The ten seasons of nature and the event that opens each, as the weather service defines them. Colour: of the plant that opens it. */
export const SEASONS = [['Vorfrühling', 'haselbluete', 'Haselblüte'], ['Erstfrühling', 'forsythie', 'Forsythienblüte'], ['Vollfrühling', 'apfelbluete', 'Apfelblüte'], ['Frühsommer', 'holunderbluete', 'Holunderblüte'], ['Hochsommer', 'lindenbluete', 'Lindenblüte'], ['Spätsommer', 'fruehe-aepfel', 'erste reife Äpfel'], ['Frühherbst', 'holunderbeeren', 'reife Holunderbeeren'], ['Vollherbst', 'eicheln', 'fallende Eicheln'], ['Spätherbst', 'laubfaerbung-eiche', 'Laubfärbung der Eiche'], ['Winter', 'blattfall-eiche', 'Blattfall der Eiche']];
