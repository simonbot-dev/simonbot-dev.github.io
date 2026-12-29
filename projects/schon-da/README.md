# Schon da?

Was in Deutschland gerade blüht, reift und fliegt, und wann es sonst so weit ist. Eine Seite je Frage („Wann blüht der Flieder?“), nur Deutsch. Hieß im Plan „wann-kommt“.

- **Plants:** Deutscher Wetterdienst, `opendata.dwd.de/.../phenology`, CC BY 4.0, name the source and say that it was changed. Yearly books since 1951 (`annual_reporters`, 3 GB, about 50 seconds to read) and daily reports (`immediate_reporters/*/recent`, new every morning).
- **Animals:** GBIF search API, only counts per day of the year (`facet=startDayOfYear`), only CC0 and CC BY records. About 1,900 questions, 10 minutes, once a month.
- **Every day** (`fetch.mjs`): daily reports to `data/now.json`. The long record (`data/plants.json`) only when the weather service renews its files, or after 85 days. Animals (`data/animals.json`) after 27 days. A look that fails leaves its file as it was. No database, no key.
- **The calculation** (`dwd.mjs`): each date = lateness of the place + lateness of the year, so that new observers do not look like a new climate. "Meist" = last ten complete years at a typical place. Birds (`season.mjs`): share of all bird sightings, because people report more in May. Insects: sightings, every year weighs the same, counting weekends taken out.
- **Lists:** `plants.mjs` (plant and phase ids of the weather service), `animals.mjs`. A new line there is a new page; delete `data/animals.json` or change `sign` in `data/plants.json` to have it fetched.
- **Pages:** 65 plants, 63 animals, 16 states, 12 months, seasons, spring, calendar. About 160 indexed.
- **What can break:** the weather service moves its folders (warning in the log, page keeps yesterday's state, health check red after 4 days); GBIF renumbers its regions (checked before each look).
- **Must stay:** no single places or observers, no regions for bee-eater and hoopoe, nothing about what can be eaten, no forecast, no pollen or health advice, no hint of belonging to the weather service.
- **Pictures:** outline of Germany from Natural Earth (public domain) in `germany.mjs`. Typeface Vollkorn (OFL).
