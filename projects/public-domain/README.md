# Free on New Year's Day / Ab wann gemeinfrei?

Answers "is X in the public domain?" for well-known authors, composers and artists: the date for each of 17 countries, and for the USA work by work. English and German.

- **Data:** Wikidata (CC0), once a month. `data/pool.json` is the fixed list of people (chosen once, so addresses never move), `data/authors.json` what Wikidata says about them. Both stay in git.
- **Rules:** `rules.mjs` (calculation) and `texts.mjs` (plain words, both languages), read at the law or the responsible office on 29 December 2026. A country that cannot be calculated safely is left out (Mexico, Russia), a single uncertain date reads "not calculated".
- **Calendar:** the build looks at today's date, so the run on 1 January turns every page over even when Wikidata is down.
- **Notes by hand:** `notes.json`, for people whose case the data cannot tell (Brecht, Milne, Saint-Exupéry, Anne Frank, Barrie), each with its source.
- **Years by hand:** `years.json` corrects about 240 years of publication where Wikidata was wrong or unclear in December 2026 (compared with Wikipedia's categories, `tools/second.mjs`). Add a line when somebody finds another one.
- **Runs:** three times on the 1st of the month and once on the 15th; a fetch only happens when the data are 20 days old.

## What can break
- Wikidata does not answer, or suddenly says something very different: last month's file stays, the site is built from it. Red after 40 days without fresh data.
- A year of death is corrected at Wikidata: the page follows at the next fetch. More than 15 changed years at once are refused.
- **A law changes.** Most likely first: New Zealand moves from 50 to 70 years by 1 May 2028. Then change `new-zealand` in `rules.mjs` (keep 50 for everybody who was free before), its text in `texts.mjs`, and the sentence in `yearPage`.
- Co-authors missing in Wikidata make a play or song look free too early. Where that is known, write a note.

Look at it: `node projects/public-domain/build.mjs && node kit/shots.mjs public-domain '' author/bertolt-brecht/`. Preview picture: `OG=en` (or `de`) before the build, then `node kit/shots.mjs public-domain og/ --og`.
