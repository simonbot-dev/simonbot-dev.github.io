// Version numbers of action tags. Runs in the build and, word for word, in the visitor's browser (the checker).
const RE = /^(?:v|release[-/]?v?|version[-/]?)?(\d+)(?:\.(\d+))?(?:\.(\d+))?(?:\.(\d+))?(?:[-+._]?(alpha|beta|rc|pre|preview|dev|canary|next|nightly|snapshot|test)?[\w.+-]*)?$/i;
/** 'v4.2.1' => {n: [4,2,1], parts: 3, pre: false}. null when it is not a version number. */
export function parse(tag) {
  const m = String(tag).match(RE); if (!m) return null;
  const n = m.slice(1, 5).filter((x) => x !== undefined).map(Number), rest = String(tag).replace(/^\D*/, '').slice(m.slice(1, 5).filter((x) => x !== undefined).join('.').length);
  return { n, parts: n.length, pre: !!rest };
}
export function cmp(a, b) { // versions, not strings: v10 is newer than v9
  const x = parse(a), y = parse(b); if (!x || !y) return (x ? 1 : 0) - (y ? 1 : 0);
  for (let i = 0; i < 4; i++) { const d = (x.n[i] ?? 0) - (y.n[i] ?? 0); if (d) return Math.sign(d); }
  return x.pre !== y.pre ? (x.pre ? -1 : 1) : Math.sign(x.parts - y.parts);
}
export const majorOf = (tag) => parse(tag)?.n[0] ?? null;
/** Tags like v4 or v4.2 that are meant to follow the newest v4.x.x: a longer version number starting the same way exists. */
export function movingTags(tags) {
  const p = tags.map((t) => [t, parse(t)]).filter(([, v]) => v), long = new Set();
  for (const [, v] of p) for (let i = 1; i < v.parts; i++) long.add(v.n.slice(0, i).join('.'));
  return new Set(p.filter(([, v]) => !v.pre && long.has(v.n.join('.'))).map(([t]) => t));
}
/** The newest version people should use. tags: [{tag, sha, day, rel}], rel = 0 no release page, 1 release, 2 marked as a trial by its makers. latest: the tag GitHub shows as the latest release.
 *  The highest version number wins, as for Dependabot. A higher number without a release page counts only if it is not older than the newest release: otherwise it is a stray. */
export function newest(tags, latest = null) {
  const by = new Map(tags.map((t) => [t.tag, t])), names = tags.map((t) => t.tag), moving = movingTags(names), date = parse(latest)?.n[0] >= 1000;
  const any = names.filter((t) => { const v = parse(t); return v && !v.pre && !moving.has(t) && (v.n[0] < 1000 || date); }).sort(cmp), real = any.filter((t) => by.get(t).rel !== 2), full = real.length ? real : any, top = full.at(-1); if (!top) return null; // all marked as trials: then the last trial
  // a release called v3 beside a tag v3.0.0 means v3.0.0
  const released = new Set(tags.filter((t) => t.rel === 1).map((t) => (moving.has(t.tag) ? full.filter((f) => by.get(f).sha === t.sha).at(-1) : t.tag))), rel = full.filter((t) => released.has(t)).at(-1);
  return !rel || rel === top || (by.get(top).day || '') >= (by.get(rel).day || '') ? top : rel;
}
/** Newest stable full version of every major line, newest line first. */
export function lines(tags, only = null) {
  const moving = movingTags(tags), top = new Map();
  for (const t of tags) { const v = parse(t); if (!v || v.pre || moving.has(t) || (only && !only.has(t))) continue; const o = top.get(v.n[0]); if (!o || cmp(t, o) > 0) top.set(v.n[0], t); }
  return [...top].sort((a, b) => b[0] - a[0]).map(([major, tag]) => ({ major, tag }));
}
/** Is this version inside a range like '>= 2.0.0, < 2.3.1'? null when the range or version cannot be compared. */
export function affected(version, range) {
  if (!parse(version)) return null;
  for (const c of String(range).split(',')) {
    const m = c.trim().match(/^(<=|>=|<|>|=)\s*(\S+)$/); if (!m || !parse(m[2])) return null; const d = cmp(version, m[2]);
    if (!(m[1] === '<' ? d < 0 : m[1] === '<=' ? d <= 0 : m[1] === '>' ? d > 0 : m[1] === '>=' ? d >= 0 : d === 0)) return false;
  }
  return true;
}
