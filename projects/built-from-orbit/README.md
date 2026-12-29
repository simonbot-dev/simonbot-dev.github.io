# Built from Orbit

The world's biggest building sites by satellite: one clear picture a year since 2017 and a fresh one about every month, with a slider, a film of all years and a short text.

- **Pictures:** Sentinel-2 (Copernicus, free for any use with the credit "Contains modified Copernicus Sentinel data <year>"), read without a key from the open archive on AWS that Element 84 keeps (`earth-search.aws.element84.com`, collection `sentinel-2-l2a`).
- **Every Wednesday** (`fetch.mjs`): brings the pictures already online back from the publishing branch (they are not in git history), installs rasterio, pillow and numpy, runs `pictures.py`, then `build.mjs`. No database, no key. Thursday is a second chance.
- **Which pass is taken** (`choose.py`): nearest to the same season, clear by the archive's cloud mask, then held against the median of the other passes, because clouds stand somewhere else each time and buildings do not. The newest picture must be clean, otherwise the old one stays another week.
- **Same look for all years of a place:** `look` in `data/pictures.json` is fixed at the first cut. Delete a place from that file to cut it anew (needed after a change of `lat`, `lon` or `km`, which is noticed by itself through `pin`).
- **The archive has already taken off the brightness offset** of scenes since 2022, also where its own flag says no. Never subtract it again.
- **Texts** (`sites.json`): written by hand, dates checked in December 2026 (`wiki` or `source` says against what). They do not renew themselves, so they give no opening dates for unfinished things.
- **Add a place:** one line in `sites.json` (center, width of the frame in km, texts), the rest happens by itself. `land: true` counts new land from the water in the pictures, `need` lowers the share that must be clear for rainy places.
- **Pages:** one per place, types, countries with more than three places, map, newest, about. About 145, all indexed. About 85 MB of pictures, growing by about 7 MB a year.
- **What can break:** the archive moves or changes its names (then nothing new is cut, the site stays as it is, the health check turns red after ten days without a look).
- **Must stay:** no military sites, no places of war, no private homes, and the credit line in the foot of every page.
