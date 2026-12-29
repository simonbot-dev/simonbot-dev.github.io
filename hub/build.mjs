// The page at the top of the address, plus robots.txt and the list of all sitemaps. Only sites with "public": true appear. Usage: node hub/build.mjs [out folder]
import { readFileSync, readdirSync, existsSync, mkdirSync, writeFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { h } from '../kit/site.mjs';
const out = process.argv[2] || 'dist/hub/_site', hub = JSON.parse(readFileSync('hub/site.json', 'utf8')), all = process.env.PREVIEW === 'yes';
const sites = readdirSync('projects').filter((s) => existsSync(`projects/${s}/site.json`)).map((s) => JSON.parse(readFileSync(`projects/${s}/site.json`, 'utf8'))).filter((s) => (s.public || all) && s.slug !== 'example');
const list = [...sites.map((s) => ({ name: s.name, url: `${s.origin}${s.base}/`, about: s.about, sitemap: `${s.origin}${s.base}/sitemap.xml` })), ...hub.elsewhere];
rmSync(out, { recursive: true, force: true }); mkdirSync(out, { recursive: true }); const write = (f, s) => writeFileSync(join(out, f), s);
const css = ':root{color-scheme:light dark;--ink:#17201b;--dim:#5b665f;--bg:#fbfbf8;--line:#d9ddd6}@media(prefers-color-scheme:dark){:root{--ink:#e9ede8;--dim:#a2ada5;--bg:#141816;--line:#2d3430}}body{margin:0;background:var(--bg);color:var(--ink);font:17px/1.55 system-ui,sans-serif}main{max-width:42rem;margin:12vh auto;padding:0 1.25rem}h1{font-size:1.5rem;letter-spacing:-.01em;margin:0 0 .4rem}p{margin:0;color:var(--dim)}ul{list-style:none;margin:2.5rem 0;padding:0;border-top:1px solid var(--line)}li{border-bottom:1px solid var(--line);padding:1.1rem 0}.s{font-size:.875rem}a{color:inherit;font-weight:600;text-underline-offset:.2em}';
const shell = (title, desc, body, extra = '') => `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${h(title)}</title><meta name="description" content="${h(desc)}">${extra}<style>${css}</style></head><body><main>${body}</main></body></html>`;
const intro = 'Public records, read automatically and kept with the date of every change. Free, no ads, no tracking.';
write('index.html', shell('Open data, kept up to date', intro, `<h1>Open data, kept up to date</h1><p>${intro}</p><ul>${list.map((s) => `<li><a href="${s.url}">${h(s.name)}</a><p>${h(s.about)}</p></li>`).join('')}</ul><p class="s">These pages set no cookies and load nothing from third parties. GitHub delivers them and handles visitors' IP addresses for that.</p>`, `<link rel="canonical" href="${hub.origin}/">`));
write('404.html', shell('Page not found', 'This page does not exist.', `<h1>This page does not exist</h1><p>It may have moved. You will find these here:</p><ul>${list.map((s) => `<li><a href="${s.url}">${h(s.name)}</a></li>`).join('')}</ul>`, '<meta name="robots" content="noindex">'));
write('robots.txt', `User-agent: *\nAllow: /\n\nSitemap: ${hub.origin}/sitemap.xml\n`);
write('sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?><sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${list.filter((s) => s.sitemap).map((s) => `<sitemap><loc>${s.sitemap}</loc></sitemap>`).join('')}</sitemapindex>`);
write(`${hub.indexnow}.txt`, hub.indexnow); write('.nojekyll', ''); write('day.txt', new Date().toISOString().slice(0, 10));
console.log(`${list.length} sites on the hub`);
