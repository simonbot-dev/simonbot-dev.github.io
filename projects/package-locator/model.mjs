// From package lists to pages: picks the names worth a page and works out, release by release, what a visitor would see.
import { readFileSync } from 'node:fs';
import { bit, standIn } from './lists.mjs';
import { relations, answer, successor, remember } from './why.mjs';
import { upstream } from './deb.mjs';
export const FAMOUS = new Set(readFileSync(new URL('./famous.txt', import.meta.url), 'utf8').split(/\s+/).filter(Boolean));

// Parts nobody installs by name. They stay in the search box but get no page.
const PARTS = /^(qml|gir1\.2-|kde-|kf[56]-|plasma-|kwin-|gnome-shell-extension-|gstreamer1\.0-|xserver-xorg-video-|gedit-plugin|nautilus-extension|librust-|golang-[a-z].*-dev$|node-|ruby-|r-cran-|r-bioc-|haskell-|libghc-|elpa-|fonts-|hunspell-|aspell-|myspell-|hyphen-|mythes-|task-|language-|lib32|libx32|lib64|php-|python-|openssh-blacklist|cpp-\d|qt[56]-|akonadi|messagelib|breeze|oxygen|calligra|ocaml-|coinor-|maint-guide|installation-|multiarch|dvidvi|xwayland|debian-|education-|exfalso|rygel)|(-(data|doc|docs|common|l10n|i18n|dbg|base|theme|themes|wallpapers?|udeb|plugins?|examples|locales?|locale-.*|x86-64-linux-gnu|i686-linux-gnu|aarch64-linux-gnu|for-host|multilib|src|source|libs|headless|jit|help-.*|runtime|linker-tools|tools|support|bin|schemas|keyring|minimal|abi|dev-bin|core|utils-extra|test|tests|testsuite|smoketest|en|de|fr|es|it|ru|ja|zh|pt|pl|nl|cs|extra|extras|compat|client-core.*|server-core.*|backend.*|driver-.*|extension-.*|thumbnailer|module|modules|java-doc|localization))$/;
const isLib = (p, n) => /^lib/.test(n) && ['libs', 'oldlibs', 'libdevel', 'introspection'].includes(p.sec);
export function weight(n, p) {
  if (FAMOUS.has(n)) return 1e6; if (PARTS.test(n)) return 0;
  if (/^lib.*-dev$/.test(n)) return 4; if (isLib(p, n)) return /\d{6,}|java$|perl$/.test(n) ? 0.05 : 0.12;
  if (/^python3-/.test(n)) return 0.35; if (['utils', 'net', 'admin', 'web', 'editors', 'shells', 'devel', 'database', 'httpd', 'graphics', 'video', 'sound', 'mail', 'vcs', 'text', 'science', 'games', 'java', 'php', 'python', 'interpreters', 'math', 'electronics', 'hamradio', 'comm', 'embedded', 'otherosfs', 'misc', 'x11', 'gnome', 'kde', 'education', 'rust', 'golang', 'javascript'].includes(p.sec)) return 1.5;
  return 0.4;
}

export function build({ rels, lists, history, pop, past = {}, max = 900 }) {
  const U = rels.filter((r) => r.os === 'ubuntu'), D = rels.filter((r) => r.os === 'debian'), live = rels.filter((r) => lists[r.code]);
  const known = new Set(history.names.keys()); for (const r of live) for (const n of lists[r.code].map.keys()) known.add(n);
  // Each release also remembers what stood in for a name in the releases before it, ended or not.
  const R = {}, before = { ubuntu: past, debian: past };
  for (const r of live) { const x = R[r.code] = relations(lists[r.code], known, before[r.os]); remember(before[r.os] = Object.create(before[r.os] || null), r.code, x, known.keys()); }
  const hi = Object.fromEntries(history.codes.map((c, i) => [c, i]));
  const has = (n, c) => (R[c] ? R[c].map.has(n) : hi[c] === undefined ? false : bit(history.names.get(n)?.m || 0, hi[c]));
  const supU = U.filter((r) => R[r.code] && !r.dev), supD = D.filter((r) => R[r.code] && !r.dev), now = supU.at(-1), lts = supU.filter((r) => r.lts).at(-1), devU = U.filter((r) => R[r.code] && r.dev).at(-1), stable = supD.at(-1);
  /** newest appearance on this system: {code, v, s, t, d, sec} */
  const last = (n, list, os) => { for (const r of [...list].reverse()) if (has(n, r.code)) { const p = R[r.code]?.map.get(n) || null, h = history.names.get(n)?.[os]; return p ? { code: r.code, v: p.v, s: p.s, t: standIn(p), d: p.d, c: p.c, sec: p.sec } : { code: r.code, v: h?.v, s: h?.s || n, t: h?.t }; } return null; };
  const about = (n) => { for (const r of [...live].reverse()) { const p = R[r.code].map.get(n); if (p) return p; } return { sec: /^lib/.test(n) ? (/-dev$/.test(n) ? 'libdevel' : 'libs') : 'utils' }; };

  // 1. Which names? Those that some supported release lacks although another release of the same system has them.
  const cand = [];
  for (const n of known) {
    const u = supU.map((r) => has(n, r.code)), d = supD.map((r) => has(n, r.code)), everU = u.some(Boolean) || U.some((r) => has(n, r.code)), everD = d.some(Boolean) || D.some((r) => !r.dev && has(n, r.code));
    let kind = null;
    if (everU && !u.at(-1)) kind = 'gone'; else if (u.at(-1) && !has(n, lts.code)) kind = 'new'; else if (u.at(-1) && u.some((x) => !x)) kind = 'new'; else if (u.every(Boolean) && !d.at(-1)) kind = everD ? 'debgone' : 'debnever'; else if (!everU && d.some(Boolean)) kind = 'debonly'; if (!kind) continue;
    const p = about(n), w = weight(n, p); if (!w) continue; const inst = pop.get(n) || 0;
    if (!FAMOUS.has(n) && (kind === 'debonly' || kind === 'debnever' || (kind === 'new' && /^lib/.test(n)) || (kind !== 'gone' && n.endsWith('t64')))) continue; // parts of the system, or Ubuntu's own packages, that nobody asks for by name
    const age = kind === 'gone' ? U.findIndex((r) => r.code === last(n, U, 'ubuntu').code) / U.length : 1; // forgotten long ago counts less
    const score = w * (inst + (FAMOUS.has(n) ? 1 : 0)) * (kind === 'new' ? 0.5 : 1) * age ** 2; if (score > (FAMOUS.has(n) ? 0 : 5000)) cand.push([n, kind, score]);
  }
  cand.sort((a, b) => b[2] - a[2]);
  // Not a whole page family for one source: at most 6 packages each (more only for the famous ones).
  const per = new Map(), chosen = []; for (const [n, kind, score] of cand) { const s = about(n).s || n, k = per.get(s) || 0; if (!FAMOUS.has(n) && k >= 5) continue; per.set(s, k + 1); chosen.push([n, kind, score]); if (chosen.length >= max) break; }

  // 2. Each page, release by release.
  const chosenNames = new Set(chosen.map((c) => c[0]));
  const page = ([n, kind]) => {
    const rel = (l) => l.filter((r) => !r.dev), lu = last(n, rel(U), 'ubuntu') || last(n, U, 'ubuntu'), ld = last(n, rel(D), 'debian') || last(n, D, 'debian'), base = lu || ld;
    const rows = live.map((r) => { const a = answer(R[r.code], n), l = (r.os === 'ubuntu' ? lu || ld : ld || lu); return { code: r.code, ...a, ...(a.is === 'here' ? (/\bsnap\b/i.test(R[r.code].map.get(n).d || '') || /snap\d/.test(a.v) ? { snap: 1 } : {}) : { next: successor(R[r.code], n, { ...l, d: l.d ?? about(n).d }) }) }; });
    // Several unrelated packages say that they replace it? Then the one that is the only answer elsewhere is meant.
    for (const r of rows) if (r.next?.kind === 'replaces' && r.next.to.length > 1) { const only = rows.map((q) => q.next).find((q) => q && q.to.length === 1 && r.next.to.includes(q.to[0])); if (only) r.next.to = [only.to[0]]; else if (new Set(r.next.to.map((t) => R[r.code].map.get(t).s)).size > 1) r.next.kind = 'several'; }
    const row = (c) => rows.find((x) => x.code === c), missing = (l) => l.filter((r) => row(r.code).is !== 'here');
    const focus = kind === 'gone' ? (row(lts.code).is !== 'here' ? lts : now) : kind === 'new' ? missing(supU.filter((r) => r.lts)).at(-1) || missing(supU).at(-1) : kind === 'debonly' ? lts : stable;
    const s = base.s, still = R[focus.code].bySource.get(s) || [];
    const fr = R[focus.code], said = { repl: [...new Set((fr.repl.get(n) || []).map((e) => e[0]))].sort().slice(0, 8), prov: (fr.prov.get(n) || []).sort().slice(0, 6).map((e) => [e, fr.map.get(e).v]) };
    return { n, kind, focus: focus.code, said, u: U.filter((r) => has(n, r.code)).map((r) => r.code), d: D.filter((r) => has(n, r.code)).map((r) => r.code), rows, last: { ubuntu: lu && { code: lu.code, v: lu.v }, debian: ld && { code: ld.code, v: ld.v } },
      about: about(n).d || null, sec: about(n).sec, src: s, srcD: ld?.s || null, still: still.length, builds: still.filter((x) => !/-(dbg|doc|data|common|l10n|dbgsym)$/.test(x)).slice(0, 8), pop: pop.get(n) || 0, same: [...chosenNames].filter((x) => x !== n && about(x).s === s).slice(0, 8) };
  };
  return { U, D, live: live.map((r) => r.code), now: now.code, lts: lts.code, dev: devU?.code || null, stable: stable.code, R, has, last, about, known, score: (n) => pop.get(n) || 0, pages: chosen.map(page), cand };
}
export const short = upstream;
