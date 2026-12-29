// Homebrew: what it no longer installs, since when, why, and what it names instead. Wording as in Homebrew's own deprecate_disable.rb.
const F = { does_not_build: 'does not build', no_license: 'has no license', repo_archived: 'has an archived upstream repository', repo_removed: 'has a removed upstream repository', unmaintained: 'is not maintained upstream', unreachable: 'is no longer reliably reachable upstream', unsupported: 'is not supported upstream', deprecated_upstream: 'is deprecated upstream', versioned_formula: 'is a versioned formula', checksum_mismatch: 'was built with a source file whose checksum has changed since' };
const C = { discontinued: 'is discontinued upstream', moved_to_mas: 'is now exclusively distributed on the Mac App Store', no_longer_available: 'is no longer available upstream', no_longer_meets_criteria: 'no longer meets the criteria for acceptable casks', unmaintained: 'is not maintained upstream', fails_gatekeeper_check: 'does not pass the macOS Gatekeeper check', unreachable: 'is no longer reliably reachable upstream' };
const num = (list, key) => new Map((list?.items || []).map((i) => [i[key], Number(String(i.count).replace(/,/g, ''))]));
/** -> [{key: 'formula/neofetch', data: {...}}] of everything deprecated or disabled */
export function brew(formulae, casks, anF, anC) {
  const out = [], add = (kind, x, name, title, count, words) => {
    if (!x.deprecated && !x.disabled) return; const off = x.disabled, r = off ? x.disable_reason : x.deprecation_reason, f = off ? x.disable_replacement_formula : x.deprecation_replacement_formula, c = off ? x.disable_replacement_cask : x.deprecation_replacement_cask;
    const safe = (n) => /^[a-z0-9][a-z0-9@+._-]*(\/[a-z0-9@+._-]+){0,2}$/i.test(n || ''); if (!safe(name)) return; // these names end up in commands
    out.push({ key: `${kind}/${name}`, data: { title, desc: x.desc || null, home: /^https?:\/\//.test(x.homepage || '') ? x.homepage : null, off, since: (off ? x.disable_date : x.deprecation_date) || null, ends: off ? null : x.disable_date || null, code: r && words[r] ? r : null, why: r ? words[r] || String(r).slice(0, 200) : null, to: safe(f) ? ['formula', f] : safe(c) ? ['cask', c] : null, inst: count || 0, license: kind === 'formula' ? x.license || null : null, v: (kind === 'formula' ? x.versions?.stable : x.version) || null, old: x.oldnames || x.old_tokens || [] } });
  };
  const af = num(anF, 'formula'), ac = num(anC, 'cask');
  for (const x of formulae) add('formula', x, x.name, x.name, af.get(x.name), F);
  for (const x of casks) add('cask', x, x.token, x.name?.[0] || x.token, ac.get(x.token), C);
  return out;
}
