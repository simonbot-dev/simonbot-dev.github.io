// Animals people ask about. [slug, scientific name, name, kind, question, start = the question is about the first ones]
// kind: sommer = comes in spring and leaves, winter = comes in autumn and leaves in spring, zug = passes through, flug = season of an insect or another animal.
const A = `
rauchschwalben|Hirundo rustica|Rauchschwalben|sommer|Wann kommen die Schwalben zurück?
mehlschwalben|Delichon urbicum|Mehlschwalben|sommer|Wann kommen die Mehlschwalben?
mauersegler|Apus apus|Mauersegler|sommer|Wann kommen die Mauersegler?
kuckuck|Cuculus canorus|Kuckucke|sommer|Wann ruft der Kuckuck?
stoerche|Ciconia ciconia|Weißstörche|sommer|Wann kommen die Störche zurück?
nachtigall|Luscinia megarhynchos|Nachtigallen|sommer|Wann singt die Nachtigall?
pirol|Oriolus oriolus|Pirole|sommer|Wann kommt der Pirol?
bienenfresser|Merops apiaster|Bienenfresser|sommer|Wann kommen die Bienenfresser?
wiedehopf|Upupa epops|Wiedehopfe|sommer|Wann kommt der Wiedehopf?
hausrotschwanz|Phoenicurus ochruros|Hausrotschwänze|sommer|Wann kommt der Hausrotschwanz?
gartenrotschwanz|Phoenicurus phoenicurus|Gartenrotschwänze|sommer|Wann kommt der Gartenrotschwanz?
zilpzalp|Phylloscopus collybita|Zilpzalpe|sommer|Wann kommt der Zilpzalp?
fitis|Phylloscopus trochilus|Fitisse|sommer|Wann kommt der Fitis?
moenchsgrasmuecke|Sylvia atricapilla|Mönchsgrasmücken|sommer|Wann singt die Mönchsgrasmücke?
bachstelze|Motacilla alba|Bachstelzen|sommer|Wann kommt die Bachstelze?
feldlerche|Alauda arvensis|Feldlerchen|sommer|Wann singt die Feldlerche?
singdrossel|Turdus philomelos|Singdrosseln|sommer|Wann singt die Singdrossel?
kiebitz|Vanellus vanellus|Kiebitze|sommer|Wann kommen die Kiebitze?
neuntoeter|Lanius collurio|Neuntöter|sommer|Wann kommt der Neuntöter?
trauerschnaepper|Ficedula hypoleuca|Trauerschnäpper|sommer|Wann kommt der Trauerschnäpper?
rotmilan|Milvus milvus|Rotmilane|sommer|Wann kommen die Rotmilane?
teichrohrsaenger|Acrocephalus scirpaceus|Teichrohrsänger|sommer|Wann kommt der Teichrohrsänger?
kraniche|Grus grus|Kraniche|zug|Wann ziehen die Kraniche?
bergfink|Fringilla montifringilla|Bergfinken|winter|Wann kommen die Bergfinken?
seidenschwanz|Bombycilla garrulus|Seidenschwänze|winter|Wann kommen die Seidenschwänze?
rotdrossel|Turdus iliacus|Rotdrosseln|winter|Wann kommen die Rotdrosseln?
wacholderdrossel|Turdus pilaris|Wacholderdrosseln|winter|Wann kommen die Wacholderdrosseln?
blaessgaense|Anser albifrons|Blässgänse|winter|Wann kommen die Wildgänse?
singschwaene|Cygnus cygnus|Singschwäne|winter|Wann kommen die Singschwäne?
erlenzeisig|Spinus spinus|Erlenzeisige|winter|Wann kommen die Erlenzeisige?
maikaefer|Melolontha melolontha|Maikäfer|flug|Wann fliegen Maikäfer?
junikaefer|Amphimallon solstitiale|Junikäfer|flug|Wann fliegen Junikäfer?
gluehwuermchen|Lamprohiza splendidula|Glühwürmchen|flug|Wann leuchten Glühwürmchen?
hirschkaefer|Lucanus cervus|Hirschkäfer|flug|Wann fliegen Hirschkäfer?
rosenkaefer|Cetonia aurata|Rosenkäfer|flug|Wann fliegen Rosenkäfer?
marienkaefer|Harmonia axyridis|Asiatische Marienkäfer|flug|Wann sieht man Marienkäfer?
hornissen|Vespa crabro|Hornissen|flug|Wann fliegen Hornissen?
wespen|Vespula germanica|Deutsche Wespen|flug|Wann ist Wespenzeit?
hummeln|Bombus terrestris|Erdhummeln|flug|Wann fliegen die ersten Hummeln?|start
holzbiene|Xylocopa violacea|Blaue Holzbienen|flug|Wann fliegt die Holzbiene?
mauerbiene|Osmia cornuta|Gehörnte Mauerbienen|flug|Wann schlüpfen Mauerbienen?
zitronenfalter|Gonepteryx rhamni|Zitronenfalter|flug|Wann fliegen Zitronenfalter?
aurorafalter|Anthocharis cardamines|Aurorafalter|flug|Wann fliegt der Aurorafalter?
tagpfauenauge|Aglais io|Tagpfauenaugen|flug|Wann fliegt das Tagpfauenauge?
kleiner-fuchs|Aglais urticae|Kleine Füchse|flug|Wann fliegt der Kleine Fuchs?
admiral|Vanessa atalanta|Admirale|flug|Wann fliegt der Admiral?
distelfalter|Vanessa cardui|Distelfalter|flug|Wann kommen die Distelfalter?
schwalbenschwanz|Papilio machaon|Schwalbenschwänze|flug|Wann fliegt der Schwalbenschwanz?
schachbrett|Melanargia galathea|Schachbrettfalter|flug|Wann fliegt der Schachbrettfalter?
taubenschwaenzchen|Macroglossum stellatarum|Taubenschwänzchen|flug|Wann kommen Taubenschwänzchen?
buchsbaumzuensler|Cydalima perspectalis|Buchsbaumzünsler|flug|Wann fliegt der Buchsbaumzünsler?
prachtlibelle|Calopteryx splendens|Gebänderte Prachtlibellen|flug|Wann fliegen die ersten Libellen?
heupferd|Tettigonia viridissima|Grüne Heupferde|flug|Wann zirpen Heupferde?
feldgrille|Gryllus campestris|Feldgrillen|flug|Wann zirpen die Grillen?
stinkwanze|Halyomorpha halys|Marmorierte Baumwanzen|flug|Wann kommen Stinkwanzen ins Haus?
wespenspinne|Argiope bruennichi|Wespenspinnen|flug|Wann sieht man Wespenspinnen?
nosferatu-spinne|Zoropsis spinimana|Nosferatu-Spinnen|flug|Wann kommen Nosferatu-Spinnen ins Haus?
kroetenwanderung|Bufo bufo|Erdkröten|flug|Wann ist Krötenwanderung?
grasfrosch|Rana temporaria|Grasfrösche|flug|Wann laichen Frösche?
laubfrosch|Hyla arborea|Laubfrösche|flug|Wann quaken Laubfrösche?
feuersalamander|Salamandra salamandra|Feuersalamander|flug|Wann sieht man Feuersalamander?
zauneidechse|Lacerta agilis|Zauneidechsen|flug|Wann kommen die Eidechsen heraus?|start
igel|Erinaceus europaeus|Igel|flug|Wann wachen Igel aus dem Winterschlaf auf?|start`;
export const ANIMALS = A.trim().split('\n').map((l) => { const [slug, sci, name, kind, q, ask] = l.split('|'); return { slug, sci, name, kind, q, ask }; });
export const LANDS = ['Baden-Württemberg', 'Bayern', 'Berlin', 'Brandenburg', 'Bremen', 'Hamburg', 'Hessen', 'Mecklenburg-Vorpommern', 'Niedersachsen', 'Nordrhein-Westfalen', 'Rheinland-Pfalz', 'Saarland', 'Sachsen-Anhalt', 'Sachsen', 'Schleswig-Holstein', 'Thüringen']; // order of GBIF's region codes DEU.1_1 to DEU.16_1, checked at every look
export const INSECTS = new Set('maikaefer junikaefer gluehwuermchen hirschkaefer rosenkaefer marienkaefer hornissen wespen hummeln holzbiene mauerbiene zitronenfalter aurorafalter tagpfauenauge kleiner-fuchs admiral distelfalter schwalbenschwanz schachbrett taubenschwaenzchen buchsbaumzuensler prachtlibelle heupferd feldgrille stinkwanze'.split(' '));
export const groupOf = (a) => (a.kind !== 'flug' ? 'Aves' : INSECTS.has(a.slug) ? 'Insecta' : null);
/** Birds that arrive just when the garden bird count of mid-May floods the portals, and that nobody counts in gardens. */
export const LATE = new Set(['neuntoeter', 'bienenfresser']);
