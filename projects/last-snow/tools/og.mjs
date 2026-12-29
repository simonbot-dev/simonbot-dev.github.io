// The picture that shows when someone shares a link. By hand, once: build the site, then
// node projects/last-snow/tools/og.mjs && node kit/shots.mjs last-snow og/ --og
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { css } from '../look.mjs';
const site = 'dist/last-snow/_site', svg = readFileSync(`${site}/new-york-ny/index.html`, 'utf8').match(/<div class="drift">.*?(<svg.*?<\/svg>)/s)[1];
mkdirSync(`${site}/og`, { recursive: true });
writeFileSync(`${site}/og/index.html`, `<!doctype html><html lang="en"><meta charset="utf-8"><link rel="icon" href="data:,"><style>${css.replace(/url\((['"]?)[^)]*archivo\.woff2\1\)/, 'url(/last-snow/archivo.woff2)')}
html,body{margin:0;height:630px;overflow:hidden;background:var(--sky)}.o{position:absolute;left:72px;top:64px;color:var(--ink)}.o b{font-size:34px;font-weight:700;font-stretch:115%}.o h1{margin:34px 0 0;font-size:150px;line-height:.92;font-stretch:72%;font-weight:700;letter-spacing:-.012em}.o p{margin:26px 0 0;font-size:33px;max-width:none}svg{position:absolute;left:0;bottom:0;width:1200px;height:120px}svg path:last-child{display:none}</style><body><div class="o"><b>Last Snow</b><h1>When did it<br>last snow?</h1><p>And the last white Christmas, in 500 American and German cities</p></div>${svg}</body></html>`);
