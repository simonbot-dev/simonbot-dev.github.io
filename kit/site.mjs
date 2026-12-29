// Helpers for a static site. A site brings its own look (a layout function and its own CSS); this file only knows what every good page needs:
// head tags, clean addresses, truthful dates, data files, search, and a gate that refuses to publish weak or broken builds.
import { readFileSync, writeFileSync, mkdirSync, rmSync, readdirSync, statSync, existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { createHash } from 'node:crypto';

export const h = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
export const slugify = (s) => String(s).normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/ß/g, 'ss').replace(/ł/g, 'l').replace(/ø/g, 'o').replace(/&/g, ' and ').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
export const csv = (rows) => rows.map((r) => r.map((v) => (v = String(v ?? ''), /[",\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v)).join(',')).join('\n') + '\n';
/** Numbers, dates and lists in the site's language. */
export const words = (lang = 'en-US') => {
  const and = new Intl.ListFormat(lang), nf = new Intl.NumberFormat(lang);
  return { nf: (n) => nf.format(n), list: (a) => and.format(a), pct: (a, b) => (b ? new Intl.NumberFormat(lang, { style: 'percent', maximumFractionDigits: a / b < 0.1 ? 1 : 0 }).format(a / b) : '–'),
    date: (d, opt = { year: 'numeric', month: 'long', day: 'numeric' }) => new Date(`${String(d).slice(0, 10)}T00:00:00Z`).toLocaleDateString(lang, { ...opt, timeZone: 'UTC' }),
    plural: (n, one, many = `${one}s`) => `${nf.format(n)} ${n === 1 ? one : many}` };
};
const strip = (html) => html.replace(/<(script|style|svg|footer|nav)[\s\S]*?<\/\1>/g, ' ').replace(/<!--day-->[\s\S]*?<!--\/day-->/g, ' ').replace(/<[^>]+>/g, ' ').replace(/&[a-z#0-9]+;/g, ' ').replace(/\s+/g, ' ').trim();
const sha = (s) => createHash('sha256').update(s).digest('hex').slice(0, 12);

/** cfg = the site's site.json. layout({head, body, page, url}) returns the whole <body>. day = date of the data (YYYY-MM-DD). */
export function site(cfg, { out, day, css = '', layout }) {
  const root = cfg.origin + cfg.base, pages = new Map(), notes = [];
  rmSync(out, { recursive: true, force: true });
  const write = (path, s) => { const f = join(out, path); mkdirSync(dirname(f), { recursive: true }); writeFileSync(f, s); };
  const url = (path = '') => `${cfg.base}/${path}`;

  /** One page. path is '' or 'folder/' or 'folder/name/'. index:false keeps it out of search engines (thin or duplicate pages). */
  function page(path, { title, desc, body, index = true, ld = [], crumbs = [], image = 'og.png', type = 'website', lang = cfg.lang || 'en', alternates = [] }) {
    if (pages.has(path)) throw new Error(`two pages at ${path}`);
    const canon = `${root}/${path}`;
    if (crumbs.length) ld = [...ld, { '@type': 'BreadcrumbList', itemListElement: [[cfg.name, ''], ...crumbs, [title, path]].map(([name, p], i) => ({ '@type': 'ListItem', position: i + 1, name, item: `${root}/${p}` })) }];
    const head = `<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${h(title)}</title><meta name="description" content="${h(desc)}">${index ? '' : '<meta name="robots" content="noindex,follow">'}<link rel="canonical" href="${canon}">${alternates.map(([l, p]) => `<link rel="alternate" hreflang="${l}" href="${root}/${p}">`).join('')}<meta property="og:site_name" content="${h(cfg.name)}"><meta property="og:title" content="${h(title)}"><meta property="og:description" content="${h(desc)}"><meta property="og:type" content="${type}"><meta property="og:url" content="${canon}">${image ? `<meta property="og:image" content="${root}/${image}"><meta name="twitter:card" content="summary_large_image">` : ''}<link rel="icon" href="${url('icon.svg')}" type="image/svg+xml">${cfg.feed ? `<link rel="alternate" type="application/atom+xml" title="${h(cfg.name)}" href="${url('feed.xml')}">` : ''}<style>${css}</style>${ld.length ? `<script type="application/ld+json">${JSON.stringify({ '@context': 'https://schema.org', '@graph': ld }).replace(/</g, '\\u003c')}</script>` : ''}`;
    const html = `<!doctype html><html lang="${lang}"><head>${head}</head>${layout({ path, title, body, url, crumbs })}</html>`;
    write(path.endsWith('.html') ? path : `${path}index.html`, html);
    pages.set(path, { title, desc, index, text: strip(html.slice(html.indexOf('<body'))), html });
  }

  /** Atom feed. entries: [{id, title, day, path, text}], newest first. */
  const feed = (title, entries) => write('feed.xml', `<?xml version="1.0" encoding="UTF-8"?><feed xmlns="http://www.w3.org/2005/Atom"><title>${h(title)}</title><id>${root}/</id><link href="${root}/feed.xml" rel="self"/><link href="${root}/"/><updated>${entries[0]?.day || day}T06:00:00Z</updated><author><name>${h(cfg.name)}</name></author>${entries.slice(0, 60).map((e) => `<entry><title>${h(e.title)}</title><id>${root}/#${h(e.id)}</id><link href="${root}/${e.path}"/><updated>${e.day}T06:00:00Z</updated><content type="text">${h(e.text)}</content></entry>`).join('')}</feed>`);

  /** Checks everything and writes the machine files. Throws when the build is not fit to be seen.
   *  meta: {file, counts, checked}: remembered in git for tomorrow's plausibility check and the health check. */
  function finish({ llms, meta } = {}) {
    const cap = { pages: 1500, files: 6000, mb: 60, thin: 450, ...cfg.limits }, bad = [], idx = [...pages].filter(([, p]) => p.index);
    const seen = new Map(), twins = new Map();
    for (const [path, p] of idx) {
      if (!p.title || p.title.length > 90) bad.push(`title missing or over 90 characters: /${path}`);
      if (!p.desc || p.desc.length < 50) bad.push(`description missing or under 50 characters: /${path}`);
      if (seen.has(p.title)) bad.push(`same title: /${path} and /${seen.get(p.title)}`); else seen.set(p.title, path);
      if ((p.html.match(/<h1[\s>]/g) || []).length !== 1) bad.push(`needs exactly one h1: /${path}`);
      if (p.text.length < cap.thin) bad.push(`only ${p.text.length} characters of text, add value or use index:false: /${path}`);
      const names = new Set(p.title.toLowerCase().split(/[^\p{L}\p{N}]+/u)); // the same text with only the name swapped is a doorway page
      const k = sha(p.text.toLowerCase().split(/[^\p{L}]+/u).filter((w) => w && !names.has(w)).join(' ')); twins.set(k, [...(twins.get(k) || []), path]);
    }
    for (const l of twins.values()) if (l.length > 1) bad.push(`${l.length} pages differ only in name and numbers: ${l.slice(0, 3).map((p) => `/${p}`).join(' ')}`);
    if (idx.length > cap.pages) bad.push(`${idx.length} indexable pages, at most ${cap.pages}`);

    write('icon.svg', cfg.icon ? readFileSync(cfg.icon, 'utf8') : '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16"><path d="M0 0h16v16H0z"/></svg>');
    write('day.txt', day); // the health check compares this with the live site
    if (llms) write('llms.txt', llms);
    write('sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${idx.map(([p]) => `<url><loc>${h(`${root}/${p}`)}</loc><lastmod>${day}</lastmod></url>`).join('')}</urlset>`);
    // publish.mjs compares these with yesterday's, so that dates in the sitemap and pings to search engines are true.
    write('pages.json', JSON.stringify(Object.fromEntries(idx.map(([p, x]) => [p, [sha(x.text), day]]))));

    const files = new Map(), walk = (d) => { for (const e of readdirSync(join(out, d), { withFileTypes: true })) { const p = d ? `${d}/${e.name}` : e.name; if (e.isDirectory()) walk(p); else files.set(p, statSync(join(out, p)).size); } }; walk('');
    const mb = [...files.values()].reduce((a, b) => a + b, 0) / 1e6;
    if (files.size > cap.files) bad.push(`${files.size} files, at most ${cap.files}`);
    if (mb > cap.mb) bad.push(`${mb.toFixed(0)} MB, at most ${cap.mb}`);
    const broken = new Set();
    for (const [path, p] of pages) {
      const plain = p.html.replace(/<script(?![^>]*src=)[\s\S]*?<\/script>/g, '');
      for (const [, t] of plain.matchAll(/(?:href|src)="([^"]*)"/g)) {
        const u = t.replace(/&amp;/g, '&').replace(/[?#].*$/, ''); if (!u) continue;
        const local = u.startsWith(root + '/') ? u.slice(root.length + 1) : u.startsWith(cfg.base + '/') ? u.slice(cfg.base.length + 1) : null;
        if (local === null) { if (u.startsWith('/') || !/^[a-z]+:/.test(u)) broken.add(`${t} on /${path}`); continue; }
        const f = decodeURIComponent(local); if (!files.has(f === '' || f.endsWith('/') ? `${f}index.html` : f)) broken.add(`${t} on /${path}`);
      }
      const out3 = plain.match(/<(?:script|img|iframe|link rel="stylesheet")[^>]+(?:src|href)="https?:\/\/(?!simonbot-dev\.github\.io)[^"]+"/); // visitors' browsers talk to nobody but us
      if (out3 && !cfg.external?.some((e) => out3[0].includes(e))) bad.push(`loads from elsewhere: ${out3[0].slice(0, 120)} on /${path}`);
    }
    for (const b of [...broken].slice(0, 10)) bad.push(`broken link: ${b}`);
    const report = { day, pages: pages.size, indexable: idx.length, files: files.size, mb: Number(mb.toFixed(1)), broken: broken.size, problems: bad.length };
    console.log(JSON.stringify(report)); for (const n of notes) console.log(n);
    if (bad.length) { for (const b of bad.slice(0, 25)) console.log(`::error::${b}`); rmSync(out, { recursive: true, force: true }); throw new Error(`${bad.length} problems, nothing to publish`); }
    if (meta) { mkdirSync(dirname(meta.file), { recursive: true }); writeFileSync(meta.file, JSON.stringify({ day, checked: meta.checked || day, counts: meta.counts }, null, 1) + '\n'); }
    return report;
  }
  return { page, write, url, feed, finish, root, pages, note: (s) => notes.push(s) };
}

/** Is today's data plausible next to what is online? counts: {name: number}. Returns a reason to refuse, or null. */
export function implausible(day, counts, metaFile, keep = 0.9) {
  if (!day || Object.values(counts).some((n) => !n)) return 'empty data';
  if (!existsSync(metaFile)) return null;
  const last = JSON.parse(readFileSync(metaFile, 'utf8'));
  if (last.day && day < last.day) return `older than what is online (${day} < ${last.day})`;
  for (const [k, n] of Object.entries(counts)) if (last.counts?.[k] && n < last.counts[k] * keep) return `${k} fell from ${last.counts[k]} to ${n}`;
  return null;
}

/** Search box behaviour. Data: JSON array of [label, extra, path]. Put <input id=q> and <ul id=r> on the page and add this once. */
export const searchScript = (dataUrl, base, none) => `<script>(()=>{let d;const q=document.getElementById('q'),r=document.getElementById('r'),n=s=>s.normalize('NFKD').replace(/[\\u0300-\\u036f]/g,'').toLowerCase(),load=()=>d||(d=fetch(${JSON.stringify(dataUrl)}).then(x=>x.json()));q.onfocus=load;q.oninput=async()=>{const l=await load(),t=n(q.value.trim());r.replaceChildren();if(!t)return;const s=l.map(c=>{const a=n(c[0]),b=n(c[1]||'');return[c,a===t||b===t?0:a.startsWith(t)?1:b.startsWith(t)?2:a.includes(t)?3:9]}).filter(c=>c[1]<9).sort((a,b)=>a[1]-b[1]).slice(0,8);for(const[c]of s){const a=document.createElement('a'),i=document.createElement('small'),e=document.createElement('li');a.href=${JSON.stringify(base)}+c[2];a.append(c[0]);i.textContent=c[1]||'';a.append(' ',i);e.append(a);r.append(e)}if(!s.length){const e=document.createElement('li');e.textContent=${JSON.stringify(none)};r.append(e)}};q.onkeydown=e=>{if(e.key==='Enter'){const a=r.querySelector('a');if(a)location=a.href}}})()</script>`;
