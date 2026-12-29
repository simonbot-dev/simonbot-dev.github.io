// Every day: fetch the source's repository, add what changed to our log, note who runs each address's name servers.
import { execFileSync } from 'node:child_process';
import { mkdirSync, writeFileSync, existsSync } from 'node:fs';
import { update } from './core.mjs';

export const provider = (host) => {
  const h = host.toLowerCase().replace(/\.$/, '');
  const known = [[/\.(cloudflare|foundationdns)\.(com|net|org)$/, 'Cloudflare'], [/\.digicertdns\.(com|net)$/, 'DigiCert'], [/\.easydns\.(com|net|org|info)$/, 'easyDNS'], [/\.microsoftonline\.com$/, 'Microsoft'], [/\.awsdns-\d+\.(com|net|org|co\.uk)$/, 'Amazon Route 53'], [/\.akam\.net$/, 'Akamai'], [/\.azure-dns\.(com|net|org|info)$/, 'Microsoft Azure'], [/\.(googledomains|google)\.com$/, 'Google'], [/\.domaincontrol\.com$/, 'GoDaddy'], [/\.worldnic\.com$/, 'Network Solutions'], [/\.registrar-servers\.com$/, 'Namecheap'], [/\.ultradns\.(com|net|org|biz|info|co\.uk)$/, 'UltraDNS'], [/\.nsone\.net$/, 'NS1'], [/\.wixdns\.net$/, 'Wix'], [/\.dreamhost\.com$/, 'DreamHost'], [/\.dnsmadeeasy\.com$/, 'DNS Made Easy'], [/\.ui-dns\.(com|org|de|biz)$/, 'IONOS'], [/\.digitalocean\.com$/, 'DigitalOcean'], [/\.dnsimple(-edge)?\.(com|org|net|io)$/, 'DNSimple']];
  return known.find(([re]) => re.test(h))?.[1] || h.split('.').slice(-2).join('.');
};
/** Zone file text to {address: provider}. */
export function nameServers(zone) {
  const out = {}; for (const m of zone.matchAll(/^([a-z0-9-]+\.gov)\.\s+\d+\s+IN\s+NS\s+(\S+)/gim)) { const n = m[1].toLowerCase(), p = provider(m[2]); (out[n] ||= new Set()).add(p); }
  return Object.fromEntries(Object.entries(out).map(([k, v]) => [k, [...v].sort().slice(0, 3)]));
}
if (import.meta.url === `file://${process.argv[1]}`) {
  const dir = 'dist/new-gov-domains', repo = process.env.SOURCE_REPO || `${dir}/source.git`; mkdirSync(dir, { recursive: true });
  if (!existsSync(repo)) execFileSync('git', ['clone', '-q', '--bare', '--single-branch', '--filter=blob:none', 'https://github.com/cisagov/dotgov-data', repo], { stdio: 'inherit' });
  const done = update(repo), zone = execFileSync('git', ['cat-file', 'blob', 'HEAD:gov.txt'], { cwd: repo, maxBuffer: 1e9 }).toString(), ns = nameServers(zone);
  if (Object.keys(ns).length < 10000) throw new Error('the zone file looks broken');
  console.log(JSON.stringify(done)); if (done.skipped.length) console.log(`::warning::skipped versions that look broken: ${done.skipped.join(', ')}`);
  writeFileSync(`${dir}/in.json`, JSON.stringify({ checked: new Date().toISOString().slice(0, 10), ns }));
}
