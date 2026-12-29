// Read-only access for AI assistants. Answers from cities.json on the website, locked until the function's setting PUBLIC is "yes".
import { mcp, norm } from '../../kit/mcp.mjs';
const site = process.env.SITE_URL || 'https://simonbot-dev.github.io/last-snow';
const ALIAS = { cologne: 'koln', munich: 'munchen', nuremberg: 'nurnberg', hanover: 'hannover', nyc: 'new york', 'new york city': 'new york', 'washington dc': 'washington' };
export function find(cities, city, state) {
  let c = norm(city).replace(/\./g, '').replace(/ß/g, 'ss'); const m = c.match(/^(.*),\s*([a-z ]+)$/); if (m && !state) { c = m[1]; state = m[2]; } c = ALIAS[c] || c; const st = state && norm(state);
  const fits = (r) => !st || norm(r.state) === st || norm(r.country) === st || (st === 'germany' && r.country === 'DE') || (/^(usa|united states)$/.test(st) && r.country === 'US'), n = (s) => norm(s).replace(/\./g, '').replace(/ß/g, 'ss');
  const own = cities.filter((r) => n(r.city) === c && fits(r)); if (own.length) return own;
  return cities.filter((r) => r.also_for.some((a) => n(a) === c || n(a).split(',')[0] === c) && (!st || fits(r)));
}
const plain = (s) => norm(s).replace(/\./g, '').replace(/ß/g, 'ss').replace(/,.*/, '').trim(), own = (city, asked) => plain(city) === (ALIAS[plain(asked)] || plain(asked));
const pick = (keys) => (r, asked) => ({ ...(!own(r.city, asked) ? { note: `No station of its own for ${asked}, this is the nearest one we follow: ${r.city}` } : {}), ...Object.fromEntries(['city', 'state', 'country', ...keys, 'record_since', 'readings_through', 'page'].map((k) => [k, r[k]])) });
const input = { city: { type: 'string', description: 'City in the United States or Germany, e.g. "Houston" or "Köln"' }, state: { type: 'string', description: 'Optional: two-letter US state or German Bundesland, when the name is not unique' } };
const tool = (name, title, description, keys, rule) => ({ name, title, description, input, required: ['city'], run: async ({ city, state }, load) => {
  const d = await load('cities.json'), l = find(d.cities, city, state); if (!l.length) throw new Error(`No station page for "${city}". Covered are ${d.cities.length} cities in the United States and Germany, see ${site}/`);
  return { results: l.slice(0, 5).map((r) => pick(keys)(r, city)), how_counted: rule, source: d.source, data_day: d.day }; } });
export default mcp({ name: 'last-snow', title: 'Last Snow', site, instructions: 'Dates of the last snowfall, white Christmas and freeze in American and German cities, worked out daily from official station readings. Always give the date and the page link.',
  tools: [
    tool('last_snow', 'When did it last snow?', 'Date and amount of the last snowfall in a US or German city, last flakes, usual date of the first snow, last freeze and the longest wait on record.', ['last_snow', 'amount', 'unit', 'last_flakes', 'snow_this_winter', 'usual_first_snow', 'winters_with_snow_of_past_30', 'longest_wait_days', 'last_freeze'], 'United States: at least 0.1 inch of new snow on that day. Germany: at least 1 cm of snow on the ground that morning.'),
    tool('white_christmas', 'Last white Christmas', 'Year of the last white Christmas in a US or German city and how many there were in the past 30 years.', ['last_white_christmas', 'white_christmases_past_30'], 'United States: at least 1 inch on the ground on the morning of December 25. Germany: at least 1 cm on the mornings of December 24, 25 and 26.'),
  ] });
