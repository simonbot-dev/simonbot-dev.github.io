# Action Pins

Answers: what is the newest version of a GitHub Action, which commit do I pin, which Node version is it made for, and what is on GitHub's runners?

- **Every night** `fetch.mjs` runs in the workflow: `git ls-remote` gives every tag with its commit (annotated tags are followed to the commit), GitHub's GraphQL gives releases, archived state and `action.yml`, the advisory database gives known weaknesses, `actions/runner-images` gives software lists.
- **Once a week** it reads the workflow files of the 6,000 most-starred living public repositories (`lib/sample.mjs`, about 10 minutes) and counts which actions they use and how. An action used by 4 or more gets a page and keeps it. Only sums are stored.
- **Everything the build needs is in `data/`** (one line per action). The Neon function only keeps the diary: which commit did a tag point to, and when did that change. The build needs its export for the page about moved tags.
- `lib/check.mjs`, `lib/version.mjs` and `lib/uses.mjs` run in the build, in the visitor's browser (checker) and in the access for assistants (`mcp.mjs`). Change them with care and run the tests.
- `lib/look.mjs` holds the look: a component data sheet, the commit drawn as a chip with 40 pins.

What can break
- GitHub renames a field or tightens its limits: the step prints a warning, `data/` stays as it was, the health check turns red after three days.
- A runner list changes its format: a list with under 60 % of the known items is ignored.
- A repository is renamed: one page, the old name is remembered in `alias`. Deleted: the page stays and says so.
- `data/` is lost: the next run builds it again; only the "since when" of tag moves lives on Neon.
- GitHub removes Node 24 one day: change `OLD` in `lib/record.mjs` and `lib/check.mjs`, and the texts in `build.mjs` (`REMOVED`, node20 page).

Force a new count: delete `data/usage.json` or set `RESAMPLE=1`.
