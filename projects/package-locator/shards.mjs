// Every package name, cut into small files by its first letters, so that the search box loads only one of them.
export function* shards(x, pages, repos, brew, brewPath, live, notes = {}, max = 650) {
  const row = ([n, u, d, su, sd]) => [n, [u, d, su || 0, sd || 0, pages.has(n) ? 1 : 0]];
  const cutUp = (rows, prefix) => { if (rows.length <= max) return [[prefix, rows]]; const next = new Map(), own = []; for (const r of rows) { const c = r[0][prefix.length]; if (c === undefined) own.push(r); else (next.get(c) || next.set(c, []).get(c)).push(r); }
    const out = own.length ? [[prefix, own]] : []; for (const [c, l] of next) out.push(...cutUp(l, prefix + c)); return out; };
  const byFirst = new Map(); for (const r of x.index.map(row)) (byFirst.get(r[0][0]) || byFirst.set(r[0][0], []).get(r[0][0])).push(r);
  const all = [...byFirst].flatMap(([c, l]) => cutUp(l, c)), pre = all.map((e) => e[0]);
  for (const [p, rows] of all) yield [`n/${p}.json`, JSON.stringify(Object.fromEntries(rows))];
  yield ['n/index.json', JSON.stringify({ day: x.day, notes, cut: pre, U: x.U, D: x.D, live, lts: x.lts, stable: x.stable, out: x.third.map((t) => t.n).filter((n) => pages.has(n)), pages: x.pages.map((p) => p.n), repos: repos.map((r) => [r.id, r.name, [...new Set([r.ubuntu, r.debian, r.any].filter(Boolean).map((s) => s.split('|')[0].replace(/^https?:\/\//, '').replace(/\/?\{.*$/, '')))], [...new Set([r.ubuntu, r.debian, r.any].filter(Boolean).map((s) => (s.split('|')[1] || '').replace(/\{r\}|\{.*?\}/g, '')).filter((s) => s.length > 2))]]), brew: brew.map((b) => [b.n, b.off ? 1 : 0, brewPath(b), b.why || '', b.to?.[1] || '']) })];
}
