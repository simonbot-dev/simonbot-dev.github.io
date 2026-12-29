# Peer Check

Answers: does this npm package support React 19 (Next 16, ESLint 10, Vite 8, TypeScript 7 ...), since which version, and what if not?

- **Every night** `fetch.mjs` reads the short document of each followed package (the one npm reads at every install, served from the registry's cache) and the full one, which has the dates, only where a version was added or a deprecation changed, plus a rolling thirtieth of the rest. Once a week it searches for new packages (50,000+ downloads a week that ask for a watched partner) and refreshes the download figures. Five questions at a time. The address `/<package>/latest` looks cheaper but answers 429 on GitHub's machines: don't use it.
- **`data/`**: `packages.jsonl` has one line per package. `runs[partner]` lists every change of its range: version, day, range, kind (`o` optional, `d` own dependency), the version before and its day. All answers are calculated from that, so a new major (React 20) needs no new download: it gets its page, charts and lists by itself the morning after. `partners.json` holds the partners' versions, `rest.txt` the names already looked at that ask for none of them.
- `lib/model.mjs` decides (with npm's own `semver`, in `vendor/`). It runs in the fetch, the build, the visitor's browser (`lib/checker.mjs`, `lib/check-ui.mjs`) and the access for assistants (`mcp.mjs`). Change it with care and run the tests.
- `lib/look.mjs`: domino tiles, one color per partner. A new partner needs a line in `lib/partners.mjs`, a color there, and one run with `FULL=1`.
- Words that matter: *named* (range written for the major), *open* (no upper end), *part*, *no*. Never write "works" or "tested". No security data: npm's terms don't allow passing it on.

What can break
- The registry is down or odd: `data/` stays as it was, the health check turns red after four days.
- Search or npm's download counter stop answering: old figures stay, no new packages. The nightly answers don't depend on it.
- npm publishes a new kind of range: shows as "unreadable".
- `data/` is lost: `FULL=1 WEEKLY=1 node projects/peer-check/fetch.mjs` rebuilds it from the topic search in about 15 minutes, minus packages without topics (then add them to `lib/also.txt`).

Access for AI assistants: a function outside this repository runs only `loader/index.mjs`. That loads the `mcp.mjs` that every build puts on the site, so it needs no new deployment.
