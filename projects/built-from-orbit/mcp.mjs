// Read-only access for AI assistants. Answers from the published JSON file.
import { mcp, norm } from '../../kit/mcp.mjs';
const SITE = 'https://simonbot-dev.github.io/built-from-orbit', get = async (load) => { const d = await load('sites.json'); if (!d) throw new Error('data not available right now'); return d; };
const brief = (x) => ({ name: x.name, type: x.type, country: x.country, about: x.about, first_picture: x.pictures[0].date, newest_picture: x.pictures.at(-1).date, side_by_side: x.side_by_side, page: x.page });
export default mcp({
  name: 'built-from-orbit', title: 'Built from Orbit', site: SITE, instructions: 'Satellite pictures (Sentinel-2) of the world\'s biggest building sites, one clear picture a year since 2017 and a fresh one about every month. Pictures are free to use with the credit line.',
  tools: [
    { name: 'find_building_site', title: 'Find a building site', description: 'Search airports, ports, dams, new cities, factories, data centers and artificial islands by name, country or type. Returns what it is, the time covered and a side-by-side picture of first and last year.', input: { search: { type: 'string', description: 'for example "The Line", "Indonesia", "dam", "data center"' } }, required: ['search'],
      run: async ({ search }, load) => { const d = await get(load), q = norm(search), l = d.sites.filter((x) => norm(`${x.name} ${x.also || ''} ${x.type} ${x.country}`).includes(q)); return { as_of: d.day, credit: d.credit, found: l.length, sites: l.slice(0, 12).map(brief), ...(!l.length && { message: 'Not among the sites shown. Try a country or a type such as airport, port, dam, solar park.' }) }; } },
    { name: 'satellite_pictures', title: 'All pictures of one building site', description: 'Dates and addresses of every satellite picture of one place, with what to look for and the main dates of the project.', input: { site: { type: 'string', description: 'name of the building site' } }, required: ['site'],
      run: async ({ site }, load) => { const d = await get(load), q = norm(site), x = d.sites.find((s) => norm(s.name) === q || s.slug === site) || d.sites.find((s) => norm(`${s.name} ${s.also || ''}`).includes(q)); return x ? { as_of: d.day, credit: d.credit, ...x } : { message: 'Not among the sites shown. Use find_building_site first.' }; } },
  ],
});
