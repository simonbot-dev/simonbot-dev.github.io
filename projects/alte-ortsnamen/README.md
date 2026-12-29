# Heute heißt es (alte-ortsnamen)

What places with an old German name are called today: about 16,800 places in 17 countries, German with English pages for the 250 largest.

- **Data:** `data/orte.tsv.gz`, one line per place: Wikidata id, country, region code, name today, name in its own script, kind, latitude, longitude, population, district, title in the German Wikipedia, names (`name~from~to~o~2`, o = older or rare form, 2 = a second source has it too). Old names do not change, so nothing is fetched on a schedule. The site is only rebuilt four times a year.
- **Made by:** the raw lists (GeoNames country files, Wikidata names, first sentences of articles in the German Wikipedia) were collected once in December 2026, `lead.mjs` reads names and years out of a sentence, `gather.mjs` compares the sources. To renew: collect the lists again, then `node projects/alte-ortsnamen/gather.mjs <raw folder>`, and set `DATA_DAY` in `build.mjs`.
- **Pages:** `places.mjs` (model), `map.mjs` (map sheet and dot maps, own drawing from Natural Earth lines in `grenzen.json` and `wasser.json`), `build.mjs`. Own pages for the 900 largest places with a confirmed or dated name, name pages from three namesakes on (indexed from four), lists by region along today's borders (`laender.mjs`), renamed 1933 to 1945.
- **In the browser:** `app.mjs` with `match.mjs`: search and the converter for lists and GEDCOM files. Nothing leaves the visitor's device.
- **Wording:** neutral about history. No territorial claims, names from the Nazi years are labelled. South Tyrol has no pages of its own because both names are official there.
- **Licence of the data:** CC BY-SA 4.0 (Wikipedia), with Wikidata (CC0) and GeoNames (CC BY 4.0).
- **Known gaps:** many villages in Ukraine, Croatia, Serbia and the Kaliningrad region, and places that no longer exist.
