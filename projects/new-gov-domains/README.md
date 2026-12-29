# New .gov

Daily log of the public .gov registry list: which addresses are new, who owns them, which changed owner, which went away. Archive since December 2014.

- **Source:** `cisagov/dotgov-data` on GitHub, public domain (CC0): `current-full.csv` (about 1,650 versions) and the zone file `gov.txt` (only for "name servers"). The security contact addresses in the last column are never read into the log, a page or a file.
- **Every day** (`fetch.mjs`): partial clone of the source, new versions compared with our log, changes appended to `data/log/<year>.tsv` (format: head of `core.mjs`), then `build.mjs`. No database, no key.
- **Broken versions** (a twentieth of the addresses missing, or the details of more than 100 owners gone) are skipped unless the next four versions say the same. Known ones: 2018-04-27, 2021-04-26 and -29, 2024-12-17 to -19.
- **More than 100 changed entries on one day** count as a rewording of the list, not as new owners.
- **Pages:** one per federal address (indexed only if it has something to tell), owners with three or more, states, months since 2022, years, changes of owner, gone. About 800 indexed.
- **Rebuild the log from zero:** empty `data/log`, full clone of the source, `update('<clone>')` from `core.mjs`, about 80 seconds.
- **What can break:** the source moves (the log keeps everything up to then, the health check turns red after five days), new column names (`parse` returns null, versions are skipped), a new kind of owner (shown as "Not stated").
- **Must stay:** the line "Not a government website" on top of every page, no seals, no flag, no contact addresses, no guesses about motives.
