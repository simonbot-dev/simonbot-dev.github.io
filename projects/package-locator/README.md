# Unable to Locate

Someone types `apt install neofetch` and gets "Unable to locate package". This site says which Ubuntu and Debian releases have the package, since when it is missing, why it went and what takes its place. It also says which PPAs and other repositories serve which release, and what Homebrew no longer installs.

**Every night** (`fetch.mjs`, in the workflow): package lists of every Ubuntu and Debian release that is still looked after, Debian's survey of installed packages (monthly), 137 third-party repositories (`repos.json`), Homebrew's data interface. Ended releases live in `data/history.tsv.gz` and `data/past.json.gz` and are never read again. New and ended releases are found by themselves from Debian's `distro-info-data`.

**Neon** (`app.mjs`, `schema.sql`) keeps the diary: which name came or went on which day, what each repository served, why a package was removed (Debian's record of removals, Launchpad; 700 packages a night, then remembered).

**What takes its place** (`why.mjs`) rests on evidence only, best first: a package provides the name, the last version was a stand-in, the same library with 64-bit time, the version left the name, a package replaces it (another source only with a shared word or the same description), another version of the same thing, a stand-in in an ended release. Another version of a library is named but never given as a command. `answer()` predicts apt's own words; checked on 29 December 2026 against the real libapt on five Ubuntu releases with 795 packages, no difference.

**Pages** (`build.mjs`, sentences in `say.mjs`, search files in `shards.mjs`, search box in `client.mjs`): packages people miss (known names in `famous.txt` or a high score in the survey, `model.mjs`), repositories, releases, Homebrew. `notes.json` holds the few remarks written by hand, each with its source. `mcp.mjs` answers assistants from the site's own files.

**What can break**
- A repository moves: its page says "no answer" or nothing. Fix its line in `repos.json`.
- Debian, Ubuntu or Homebrew is down, or a checksum does not fit: that night is skipped and yesterday's site stays.
- A 403 counts as "nothing there", because storage buckets answer that way.
- A wrong successor: look at the rule in `why.mjs`, or put a fourth field `1` on a note to silence it.

Never give set-up commands for third-party repositories, only a link to their own page. Package names are checked against `[a-z0-9+.-]` before they get into a command.
