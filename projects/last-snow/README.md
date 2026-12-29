# Last Snow

When did it last snow in this city, when was the last white Christmas, the last freeze, and how unusual is the wait? One page per city, 282 American ones in English and 222 German ones in German, plus overviews by state and topic. No database: everything lives in `data/`.

**Every day** `fetch.mjs` reads the running winter afresh and writes `now-us.json` and `now-de.json`. **Once a year**, after 20 August, or when a city is new, it rebuilds the closed winters (`history-*.json.gz`, about 10 minutes). `build.mjs` needs no network.

**Sources**
- US: NOAA GHCN-Daily on Amazon's open data shelf (public domain). It runs about three days behind, so the newest days come from the National Weather Service's daily climate reports, kept by the Iowa Environmental Mesonet. The same reports fill days since 2001 on which the archive has no snow reading, common at southern airports: `reports-us.json.gz` (closed winters, asked once a year), `reports-now.json` (running winter).
- Germany: Deutscher Wetterdienst, daily station readings (CC BY 4.0, "recent" and "historical").
- By hand: `extra.json` (snow the archives miss, with source), `missed.json` (cold wet days without a reading on which a neighbor within 16 miles measured snow, made by `tools/missed.mjs`), `us.json` and `de.json` (cities and their stations, made by `tools/us-cities.mjs` and `tools/de-cities.mjs`), `maps.json`.

**What counts** US: 0.1 inch of new snow. Germany: 1 cm on the ground in the morning. A winter counts as snowless only if 90% of its days are known and no cold wet day lacks a reading (`sure()` in `snow.mjs`). Hail is filtered out by temperature, single faulty depths by their neighbors. One station speaks for a winter; neighbors stand in only for whole winters it missed.

**What can break**
- A source is down: yesterday's file stays, pages show the date of their newest reading. The gate stops the build when more than a few cities vanish.
- A station closes: its page falls behind. Give the city another station in `us.json` or `de.json`, delete its line in the history file's `cities`, and the next run fetches it.
- DWD renames columns: `table()` in `de.mjs` stops with "columns changed".
- The reports' address changes: US pages run three days behind and new gaps stay open. Pages then say how many cold wet days have no reading.

`og.png`: build, then `node projects/last-snow/tools/og.mjs && node kit/shots.mjs last-snow og/ --og`. `mcp.mjs` answers assistants from `cities.json`; it goes live with the site.
