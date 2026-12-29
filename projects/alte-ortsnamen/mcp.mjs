// Read-only access for AI assistants. Answers from the published JSON file.
import { mcp } from '../../kit/mcp.mjs';
import { finder } from './match.mjs';
import { LAND, REGION } from './laender.mjs';
import { WAY } from './model.mjs';
const SITE = 'https://simonbot-dev.github.io/alte-ortsnamen'; let kept, day;
const get = async (load) => { const d = await load('orte.json'); if (!d) throw new Error('data not available right now'); if (day !== d.day) { kept = finder(d.places.map(([n, today, region, district, lat, lon, pop, slug, wiki, near]) => ({ names: n.split('|'), today, region, district, lat, lon, pop, slug, wiki: wiki === 1 ? today : wiki, near: near && `${near[1]} km ${WAY[near[2]][1]} of ${d.towns[near[0]]}` }))); day = d.day; } return kept; };
const show = (p) => { const [c, a] = p.region.split('.'); return { old_names: p.names, name_today: p.today, country: LAND[c][1], region: REGION[c]?.[a]?.[1] || undefined, district: p.district || undefined, location: p.near || undefined, latitude: p.lat, longitude: p.lon, population: p.pop || undefined, page: p.slug ? `${SITE}/${p.slug}/` : undefined }; };
export default mcp({
  name: 'alte-ortsnamen', title: 'Now called (Heute heißt es)', site: SITE, instructions: 'Old German place names in Central and Eastern Europe, Alsace, Lorraine and South Tyrol, and what the places are called today. Compiled from Wikipedia, Wikidata and GeoNames, CC BY-SA 4.0.',
  tools: [{ name: 'place_today', title: 'What is this place called today?', description: 'Finds the present name, country and coordinates for an old German place name as written in records, for example "Allenstein", "Gellen, Kreis Ortelsburg, Ostpreussen" or "Neudorf, Silesia". Many names existed several times: "certain" says whether the match is clear, otherwise compare the candidates by region and nearest town.', input: { name: { type: 'string', description: 'old name, if possible with county (Kreis) or province after a comma' } }, required: ['name'],
    run: async ({ name }, load) => { const r = (await get(load))(name, 10); return { as_of: day, certain: r.sure, spelling: r.how || 'none', found: r.total || 0, places: r.hits.map(show), ...(!r.hits.length && { message: 'Not in the collection. Small hamlets and deserted villages are often missing.' }) }; } }],
});
