// Counts of sightings per day of the year, from GBIF's public search. Only numbers: no single sighting, no place, no observer.
const API = 'https://api.gbif.org/v1/', sleep = (ms) => new Promise((r) => setTimeout(r, ms));
export async function get(path) { for (let i = 0; ; i++) { const r = await fetch(API + path, { headers: { 'user-agent': 'open-data-site/1.0' }, signal: AbortSignal.timeout(60000) }).catch((e) => ({ status: e.name })); if (r.ok) return r.json(); if (i > 4 || r.status === 400) throw new Error(`GBIF ${r.status} ${path.slice(0, 90)}`); await sleep(Math.max(Number(r.headers?.get?.('retry-after')) * 1000 || 0, 4000 * (i + 1))); } }
export async function taxon(name) { const m = await get(`species/match?name=${encodeURIComponent(name)}&kingdom=Animalia&strict=true`); if (m.matchType !== 'EXACT' || !['SPECIES', 'CLASS'].includes(m.rank)) throw new Error(`GBIF does not know ${name}`); return m.acceptedUsageKey || m.usageKey; }
const OPEN = 'license=CC0_1_0&license=CC_BY_4_0', SEEN = 'country=DE&hasCoordinate=true&hasGeospatialIssue=false&basisOfRecord=HUMAN_OBSERVATION&limit=0';
/** 366 numbers. Days without a real date (month or year only) have no startDayOfYear facet of their own; 1 January is cleaned later. */
export async function days(key, { years, land } = {}) {
  const r = await get(`occurrence/search?${SEEN}&${OPEN}&taxonKey=${key}&year=${years}${land ? `&gadmGid=DEU.${land}_1` : ''}&facet=startDayOfYear&facetLimit=400`), a = Array(366).fill(0);
  for (const f of r.facets?.[0]?.counts || []) { const d = Number(f.name); if (d >= 1 && d <= 366) a[d - 1] += f.count; }
  return a;
}
/** Runs jobs two at a time, politely. */
export async function all(jobs) { const out = []; let i = 0; await Promise.all([0, 1, 2].map(async () => { for (;;) { const k = i++; if (k >= jobs.length) return; out[k] = await jobs[k](); await sleep(60); } })); return out; }
