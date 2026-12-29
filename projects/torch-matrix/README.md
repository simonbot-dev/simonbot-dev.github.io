# Which Torch
Answers "which torch, torchvision, torchaudio, CUDA and Python fit together, and what do I type?" and "which torch does vLLM, xFormers, ... need?".

- **Files that exist:** the index pages `https://download.pytorch.org/whl/{torch,torchvision,torchaudio}/`, once a day, and PyPI. A file name says version, build, Python and system.
- **What belongs together:** `requires_dist` of each release on PyPI. Where a release names no torch, the one of the same day counts.
- **Tested lines:** `verify.mjs` lets uv resolve every line for the oldest and newest Python it covers (all of them if one fails). Results stay in `data/tested.json`; failed ones are tried again after a week. The site shows only what passed.
- **By hand, with sources:** `facts.mjs` (Python dates, driver rule, card families before torch 2.16).

| File | Job |
|---|---|
| `fetch.mjs`, `pypi.mjs` | read the sources; the demands of a release never change, so only new releases are read |
| `lib.mjs`, `model.mjs`, `reckon.mjs` | wheel names, version order, markers; sets; lines that passed |
| `explain.mjs`, `client.js` | picker and checker in the browser, `explain.mjs` is also used by `mcp.mjs` |
| `build.mjs`, `style.css` | pages |

Never show a line that is not in `tested.json`. A package release with an open demand (`>=2.1`) older than the torch in question is not offered if newer releases refuse that torch.

What can break: the index changes its page format (fetch stops, old site stays); uv 0.11.32 disappears (new lines stay off the site, a warning in the log); RELEASE.md changes its table (warning, old table stays). The assistants' access (`mcp.mjs`) is one function at the address in `site.json`, it reads only the published JSON files. No Neon project of its own; `looked.json` says when the last complete look was.
To see the site without tests: `TESTED=<file>` replaces `data/tested.json`.
