// Finds `uses:` lines in workflow text without a YAML parser. Runs in the collector and, word for word, in the visitor's browser (the checker).
const LINE = /^(\s*(?:-\s+)?(?:"uses"|'uses'|uses)\s*:\s*)(["']?)([^\s"'#]+)\2([ \t]*)(?:#[ \t]*(.*?))?\s*$/;
const REF = /^([A-Za-z0-9](?:[A-Za-z0-9-]*))\/([\w.-]+)((?:\/[\w.@ -]+)*?)@([^@\s$]+)$/;
/** One line => {pre, quote, value, gap, comment, owner, repo, path, ref, sha} or null. Local (./x) and docker:// uses give {local} or {docker}. */
export function useLine(line) {
  const m = line.match(LINE); if (!m) return null;
  const [, pre, quote, value, gap, comment = ''] = m, base = { pre, quote, value, gap, comment };
  if (value.startsWith('./') || value.startsWith('../')) return { ...base, local: true };
  if (value.startsWith('docker://')) return { ...base, docker: true };
  const r = value.match(REF); if (!r || /^\.+$/.test(r[2])) return null;
  return { ...base, owner: r[1], repo: r[2], path: r[3].slice(1), ref: r[4], sha: /^[0-9a-f]{40}$/i.test(r[4]) };
}
/** All uses in a text, with line numbers from 0. */
export const usesIn = (text) => String(text).split(/\r?\n/).map((l, i) => { const u = l.length < 1000 && l.includes('uses') ? useLine(l) : null; return u && { ...u, line: i }; }).filter(Boolean);
/** The version named in the comment behind a pin: '# v4.2.1', '# tag=v4', '# pin@v3', '# actions/checkout@v4'. */
export const commentVersion = (c) => String(c).match(/(?:^|[\s@=:(])(v?\d+(?:\.\d+){0,3}(?:-[\w.]+)?)(?=$|[\s,;)])/)?.[1] ?? null;
