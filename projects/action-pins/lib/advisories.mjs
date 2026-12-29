// Known weaknesses of actions from GitHub's Advisory Database (CC BY 4.0).
import { gql } from './github.mjs';
export async function advisories() {
  const out = []; let after = null;
  for (let p = 0; p < 20; p++) {
    const d = await gql('query($a:String){securityVulnerabilities(ecosystem:ACTIONS,first:100,after:$a){pageInfo{hasNextPage endCursor}nodes{package{name}vulnerableVersionRange firstPatchedVersion{identifier}severity advisory{ghsaId summary publishedAt withdrawnAt identifiers{type value}}}}}', { a: after }), c = d.securityVulnerabilities;
    for (const n of c.nodes) if (!n.advisory.withdrawnAt) out.push({ key: n.package.name.toLowerCase(), range: n.vulnerableVersionRange, fixed: n.firstPatchedVersion?.identifier || null, severity: n.severity.toLowerCase(), id: n.advisory.ghsaId, cve: n.advisory.identifiers.find((i) => i.type === 'CVE')?.value || null, text: n.advisory.summary.slice(0, 200), day: n.advisory.publishedAt.slice(0, 10) });
    if (!c.pageInfo.hasNextPage) break; after = c.pageInfo.endCursor;
  }
  return out.sort((a, b) => (a.day < b.day ? 1 : -1) || (a.id < b.id ? -1 : 1));
}
