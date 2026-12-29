// Stored readings in, finished site out. Needs no network. Usage: node projects/last-snow/build.mjs [out folder] [data folder]
import { readFileSync, existsSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { site, words, csv, implausible } from '../../kit/site.mjs';
import { km, dayAt } from './snow.mjs';
import { facts, xmas } from './facts.mjs';
import { css } from './look.mjs';
import * as US from './pages-us.mjs';
import * as DE from './pages-de.mjs';
import { lists as usLists } from './lists-us.mjs';
import { lists as deLists } from './lists-de.mjs';
const here = new URL('./', import.meta.url).pathname, cfg = JSON.parse(readFileSync(`${here}site.json`, 'utf8')), [out = 'dist/last-snow/_site', data = `${here}data/`] = process.argv.slice(2);
const load = (f) => (existsSync(data + f) ? JSON.parse(f.endsWith('.gz') ? gunzipSync(readFileSync(data + f)) : readFileSync(data + f, 'utf8')) : null), stop = (why) => { console.log(`::warning::${why}, the site stays as it is`); process.exit(); };
const maps = load('maps.json'), extra = load('extra.json') || {}, missed = load('missed.json') || {};
const country = (c, white) => {
  const list = load(`${c}.json`), old = load(`history-${c}.json.gz`), now = load(`now-${c}.json`); if (!list || !old || !now) stop(`no data for ${c}`);
  const F = list.filter((x) => old.cities[x.slug]?.w.length && now.cities[x.slug]?.w.length).map((x) => facts({ ...x, note: extra[x.slug]?.note, xmas: extra[x.slug]?.xmas, lent: (missed[x.slug] || []).filter((d) => !extra[x.slug]?.days?.some((e) => e[0] === d[0])) }, old.cities[x.slug], now.cities[x.slug])).filter((f) => f.rows.length >= 8 && (f.last || (c === 'us' && f.risk <= 100)));
  return { F, X: new Map(F.map((f) => [f, xmas(f, white)])), checked: now.checked };
};
const us = country('us', US.white), de = country('de', DE.white), day = [us.checked, de.checked].sort().at(-1), old = [us.checked, de.checked].sort()[0];
// Pages for places that never had measurable snow, not even flakes, would all say the same: only the big ones get one.
us.F = us.F.filter((f) => f.last || f.lastFlakes || f.c.pop >= 150000 || f.c.slug === 'key-west-fl');
const metaFile = process.env.META || `${data}meta.json`, counts = { us: us.F.length, de: de.F.length, readings: us.F.reduce((t, f) => t + f.years, 0) + de.F.reduce((t, f) => t + f.years, 0) }, no = implausible(day, counts, metaFile); if (no) stop(no);

const link = (u, p, t, x = '') => `<a href="${u(p)}"${x}>${t}</a>`, we = words('en-US'), wd = words('de-DE');
const layout = ({ body, url }) => `<body><header class="sky"><div class="in"><nav aria-label="${body.de ? 'Hauptmenü' : 'Main'}">${body.de ? `<a class="b" href="${url('de/')}">Letzter Schnee</a>${link(url, 'de/weisse-weihnachten/', 'Weiße Weihnachten')}${link(url, 'de/erster-schnee/', 'Erster Schnee')}${link(url, 'de/laengste-wartezeit/', 'Rangliste')}${link(url, '', 'USA', ' lang="en" hreflang="en"')}` : `<a class="b" href="${url()}">Last Snow</a>${link(url, 'white-christmas/', 'White Christmas')}${link(url, 'first-snow/', 'First snow')}${link(url, 'longest-wait/', 'Longest waits')}${link(url, 'states/', 'States')}${link(url, 'de/', 'Deutschland', ' lang="de" hreflang="de"')}`}</nav>${body.top}</div></header><main><div class="in">${body.main}</div></main><footer><div class="in">${body.de
  ? `<p>Zahlen vom <!--day-->${wd.date(day)}<!--/day-->. Daten: Deutscher Wetterdienst, CC BY 4.0, von uns ausgewertet. Keine amtliche Auskunft.</p><p>${link(url, 'de/ueber/', 'Daten, Methode, Datenschutz')} · ${link(url, 'last-snow-de.csv', 'Tabelle (CSV)')} · <a href="${cfg.origin}/">Weitere Seiten von simonbot-dev</a></p>`
  : `<p>Checked <!--day-->${we.date(day)}<!--/day-->. Readings: NOAA and the National Weather Service. Not an official statement of either.</p><p>${link(url, 'about/', 'Data, method, privacy')} · ${link(url, 'last-snow-us.csv', 'Table (CSV)')} · ${link(url, 'feed.xml', 'Feed')} · <a href="${cfg.origin}/">More sites by simonbot-dev</a></p>`}</div></footer></body>`;
const s = site(cfg, { out, day, css, layout }); s.ask = cfg.mcp;
for (const f of ['archivo.woff2', 'archivo-license.txt', 'og.png']) if (existsSync(here + f)) s.write(f, readFileSync(here + f));
const near = (F, f) => F.filter((g) => g !== f).map((g) => [km(...f.c.at, ...g.c.at), g]).sort((a, b) => a[0] - b[0]).slice(0, 5).map((x) => x[1]);
for (const f of us.F) US.city(s, f, us.X.get(f), near(us.F, f), day);
for (const f of de.F) DE.city(s, f, de.X.get(f), near(de.F, f), day);
usLists(s, us.F, us.X, day, maps.us); deLists(s, de.F, de.X, day, maps.de);

// For search, people with spreadsheets and assistants
const row = (f, X, c) => { const e = f.last && f.events.find((v) => v[0] === f.last), x = X.get(f); return { city: f.c.name, state: f.c.state, country: c, page: `${s.root}/${c === 'DE' ? 'de/' : ''}${f.c.slug}/`, last_snow: f.last, amount: e ? (c === 'US' ? e[1] / 10 : e[1]) : null, unit: c === 'US' ? 'inches of new snow that day' : 'cm of snow on the ground that morning', last_flakes: f.lastFlakes, snow_this_winter: f.cur.first !== null, usual_first_snow: f.firstMedian === null ? null : dayAt(f.y0, f.firstMedian).slice(5), winters_with_snow_of_past_30: f.recent.filter((r) => r.first !== null).length, last_white_christmas: x.last, white_christmases_past_30: x.yes30, last_freeze: f.frost, longest_wait_days: f.closed[0]?.days ?? null, record_since: f.start, readings_through: f.asOf, also_for: f.c.also.map((a) => (Array.isArray(a) ? a.join(', ') : a)) }; };
const R = [...us.F.map((f) => row(f, us.X, 'US')), ...de.F.map((f) => row(f, de.X, 'DE'))], cols = Object.keys(R[0]).filter((k) => k !== 'also_for');
for (const c of ['US', 'DE']) s.write(`last-snow-${c.toLowerCase()}.csv`, csv([cols, ...R.filter((r) => r.country === c).map((r) => cols.map((k) => r[k]))]));
s.write('cities.json', JSON.stringify({ day, source: 'NOAA GHCN-Daily, National Weather Service, Deutscher Wetterdienst (CC BY 4.0, processed)', cities: R }));
const seen = new Set(), S = []; const add = (label, extra2, path) => { const k = `${label}|${extra2}`; if (!seen.has(k)) { seen.add(k); S.push([label, extra2, path]); } };
for (const f of us.F) add(f.c.name, US.STATES[f.c.state], `${f.c.slug}/`); for (const f of de.F) add(f.c.name, f.c.state, `de/${f.c.slug}/`);
for (const [n, k] of [['Cologne', 'koeln'], ['Munich', 'muenchen'], ['Nuremberg', 'nuernberg'], ['Hanover', 'hannover']]) if (de.F.some((f) => f.c.slug === k)) add(n, 'Deutschland', `de/${k}/`);
for (const f of us.F) for (const [n, t] of f.c.also) add(n, `${US.STATES[t]}, see ${f.c.name}`, `${f.c.slug}/`); for (const f of de.F) for (const n of f.c.also) add(n, `siehe ${f.c.name}`, `de/${f.c.slug}/`);
s.write('search.json', JSON.stringify(S));
// Feed: first snow of the winter where snow is a regular guest, and every snowfall where it is not
const news = us.F.flatMap((f) => (f.chance < 0.5 ? f.events.filter((e) => e[0] >= `${f.y0}-07-01`).map((e) => ({ id: `${f.c.slug}-${e[0]}`, day: e[0], title: `Rare snow in ${f.c.name}, ${f.c.state}: ${US.inch(e[1])}`, path: `${f.c.slug}/`, text: `${US.inch(e[1])} on ${US.D(e[0])}. Measurable snow came in ${f.recent.filter((r) => r.first !== null).length} of the past ${f.recent.length} winters.` })) : f.cur.first !== null ? [{ id: `${f.c.slug}-${f.y0}`, day: dayAt(f.y0, f.cur.first), title: `First snow of the winter in ${f.c.name}, ${f.c.state}`, path: `${f.c.slug}/`, text: `First measurable snow on ${US.D(dayAt(f.y0, f.cur.first))}.${f.firstMedian !== null ? ` Usual date: ${US.MD(f.firstMedian, f.y0)}.` : ''}` }] : [])).sort((a, b) => (a.day < b.day ? 1 : a.day > b.day ? -1 : a.id < b.id ? -1 : 1));
s.feed('Last Snow: first and rare snowfalls in US cities', news);
s.finish({ meta: { file: metaFile, counts, checked: old }, llms: `# Last Snow\n\n> When it last snowed, froze or had a white Christmas in ${us.F.length} American and ${de.F.length} German cities, worked out every day from official station readings (NOAA GHCN-Daily, National Weather Service, Deutscher Wetterdienst).\n\nUS dates are days with at least 0.1 inch of new snow. German dates are mornings with at least 1 cm of snow on the ground. White Christmas: US at least 1 inch on the ground on December 25, Germany at least 1 cm on the mornings of December 24, 25 and 26.\n\n- [All cities as JSON](${s.root}/cities.json): one object per city with last_snow, amount, last_flakes, last_white_christmas, last_freeze, usual_first_snow, record_since, readings_through\n- [US table (CSV)](${s.root}/last-snow-us.csv)\n- [German table (CSV)](${s.root}/last-snow-de.csv)\n- [How we count](${s.root}/about/)\n- City pages: ${s.root}/houston-tx/ , ${s.root}/de/koeln/\n` });
