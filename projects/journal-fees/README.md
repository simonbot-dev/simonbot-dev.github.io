# Journal Fees
Answers "what does it cost to publish in <journal>?" with two separate numbers: the list price (what the journal asks) and what universities paid.

- **List prices:** DOAJ's journal list, https://doaj.org/csv (CC0), once a week. The file can be weeks old; its own date counts.
- **History:** `data/archive.tsv`, made once with `once/archive.py` from 14 lists of 2015 to 2026 that DOAJ put on Zenodo (community `doajdata`, CC0). From 28 November 2026 on the site's own diary goes on (a small Postgres database, see `kit/ledger.sql`).
- **Payments:** newest release of OpenAPC (Open Database License). Any table made from it must carry the same licence and credit, see `/about/`. Amounts are euros with tax.
- **Exchange rates:** European Central Bank, only to sort and compare list prices.

Never mix list price and payments. Never say anything about a journal's quality. No institution gets a page.

| File | Job |
|---|---|
| `fetch.mjs` | gets the three sources, writes the diary, then `in.json` |
| `lib.mjs`, `subjects.mjs` | reading and reckoning, tested without network |
| `model.mjs` | one record per journal, comparison group, changes, addresses |
| `figures.mjs`, `style.css`, `build.mjs` | the look and the pages |
| `mcp.mjs` | two questions for AI assistants |
| `data/addresses.json` | ISSN to page address: an address once given is kept |

What can break: DOAJ renames a column (fetch stops with "column missing", old site stays); a list shrinks by over 10 % (build refuses); OpenAPC changes its file path. `health.mjs` turns red after 10 days without a good look.
