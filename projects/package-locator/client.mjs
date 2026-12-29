// The two scripts of the site: the search box on the first page and the copy buttons. Both only add comfort.
export const copier = `<script>for(const c of document.querySelectorAll('.cmd')){const b=document.createElement('button');b.type='button';b.textContent='Copy';b.onclick=()=>navigator.clipboard.writeText(c.querySelector('code').textContent).then(()=>{b.textContent='Copied';setTimeout(()=>b.textContent='Copy',1500)});navigator.clipboard&&c.append(b)}</script>`;

/** What did they paste? -> {names: [..]} or {repo: address, code} */
export function read(text) {
  const t = String(text).replace(/[\u2018\u2019\u201c\u201d`]/g, "'").replace(/\s+/g, ' ').trim().slice(0, 6000), N = "([A-Za-z0-9][A-Za-z0-9+._-]*)"; let m;
  if ((m = t.match(/https?:\/\/([^\s']+)\s+([\w./-]+)\s+(?:In)?Release/)) || (m = t.match(/https?:\/\/([^\s']+?)\/dists\/([\w.-]+)/)) || (m = t.match(/ppa:([\w.+-]+\/[\w.+-]+)/))) return { repo: m[1].replace(/^ppa\.launchpad\.net/, 'ppa.launchpadcontent.net').toLowerCase(), code: (m[2] || '').split(/[-/]/)[0], all: t };
  const tidy = (l) => [...new Set(l.map((n) => n.toLowerCase().replace(/[.,]+$/, '').replace(/:(amd64|i386|arm64|armhf)$/, '')).filter(Boolean))].slice(0, 6);
  for (const re of [`[Uu]nable to locate package '?${N}`, `Package '${N}' has no installation candidate`, `Package ${N} is (?:not available|a virtual package)`, `(?:Error|Warning): (?:Cask )?'?${N}'? has been (?:disabled|deprecated)`, `No available (?:formula|cask)[^']*'${N}'`, `find any package by (?:glob|regex) '${N}'`]) { const l = [...t.matchAll(new RegExp(re, 'g'))].map((x) => x[1]); if (l.length) return { names: tidy(l) }; }
  if ((m = t.match(/(?:apt|apt-get|aptitude|brew)(?: -+[\w-]+)* install (.+)/))) return { names: tidy(m[1].split(/\s*(?:&&|;|\|)/)[0].split(' ').filter((w) => /^[a-z0-9][a-z0-9+.:_-]+$/i.test(w))) };
  const w = t.split(' '); return { names: tidy(w.length > 1 && w.every((x) => /^[a-z0-9][a-z0-9+.:-]+$/.test(x)) && /[-\d]/.test(t) ? w : [w.join('-').replace(/^'|'$/g, '')]) };
}

const run = (base) => {
  const q = document.getElementById('q'), out = document.getElementById('out'), files = new Map(); let ix, turn = 0;
  const get = (p) => { if (!files.has(p)) files.set(p, fetch(`${base}/n/${encodeURIComponent(p)}.json`).then((r) => (r.ok ? r.json() : {}))); return files.get(p); };
  const el = (t, a, ...k) => { const e = document.createElement(t); for (const [x, v] of Object.entries(a || {})) if (v) e[x === 'cls' ? 'className' : x] = v; e.append(...k.filter(Boolean)); return e; };
  const bit = (m, i) => Math.floor(parseInt(m, 36) / 2 ** i) % 2 === 1, cmd = (c) => { const b = el('button', { type: 'button' }, 'Copy'); b.onclick = () => navigator.clipboard.writeText(c).then(() => { b.textContent = 'Copied'; setTimeout(() => { b.textContent = 'Copy'; }, 1500); }); return el('div', { cls: 'cmd' }, el('code', {}, c), navigator.clipboard ? b : null); };
  const show = async () => {
    const mine = ++turn, raw = q.value; if (!raw.trim()) { out.replaceChildren(); return; } ix ||= await get('index'); const w = read(raw), box = [];
    if (w.repo) {
      const fit = (e) => Math.max(0, ...e[2].map((a) => { const l = a.toLowerCase(); return w.repo.startsWith(l) || l.includes(`/${w.repo}/`) ? l.length : 0; })) + (e[3].some((s) => w.all.includes(s)) ? 100 : 0), top = Math.max(0, ...ix.repos.map(fit)), rs = top ? ix.repos.filter((e) => fit(e) === top).slice(0, 12) : [], rel = ix.live.find((e) => e.code === w.code), ask = `Which releases it serves${rel ? `, ${rel.label} included` : ''}`;
      box.push(el('div', { cls: 'hit' }, el('h2', {}, rs.length === 1 ? rs[0][1] : w.repo), !rs.length ? el('p', {}, `We do not watch this repository. The message means that it has no folder for ${rel ? rel.label : 'your release'}: its maker has not published packages for it, or no longer does.`) : rs.length === 1 ? el('p', {}, el('a', { href: `${base}/repo/${rs[0][0]}/` }, ask)) : el('ul', { cls: 'sug' }, ...rs.map((e) => el('li', {}, el('a', { href: `${base}/repo/${e[0]}/` }, e[1]))))));
    } else for (const n of w.names) {
      const pre = ix.cut.filter((p) => n.startsWith(p)).sort((a, b) => b.length - a.length)[0], hit = pre && (await get(pre))[n], br = ix.brew.find((b) => b[0] === n), note = ix.notes[n], n0 = box.length; if (mine !== turn) return;
      if (hit) {
        const [u, d, su, sd, page] = hit, on = (r) => { const i = ix.U.indexOf(r.code); return i >= 0 ? bit(u, i) : bit(d, ix.D.indexOf(r.code)); }, yes = ix.live.filter(on), no = ix.live.filter((r) => !on(r) && !r.dev), was = ix.U.some((c, i) => bit(u, i)), lts = ix.live.find((r) => r.code === ix.lts), stable = ix.live.find((r) => r.code === ix.stable), there = yes.some((r) => !r.dev);
        box.push(el('div', { cls: 'hit' }, el('h2', {}, n), yes.length ? el('p', {}, el('b', {}, 'There: '), yes.map((r) => r.label).join(', ')) : el('p', {}, 'In no release that is still looked after.'), no.length && yes.length ? el('p', {}, el('b', { cls: 'no' }, 'Missing: '), no.map((r) => r.label).join(', ')) : null, note ? el('p', {}, note) : null,
          su && !note ? el('p', { cls: 'on' }, `On ${lts.label} instead:`) : null, su && !note ? cmd(`sudo apt install ${su}`) : null, sd && sd !== su && !note ? el('p', { cls: 'on' }, `On ${stable.label} instead:`) : null, sd && sd !== su && !note ? cmd(`sudo apt install ${sd}`) : null,
          !su && !sd && was && !on(lts) && !note ? el('p', {}, `No package takes its place by itself on ${lts.label}.`) : null, there && no.length ? el('p', { cls: 'on' }, 'Where it is there:') : null, there ? cmd(`sudo apt update && sudo apt install ${n}`) : null, page ? el('p', {}, el('a', { href: `${base}/apt/${n}/` }, 'Why, since when, and every release')) : null));
      } else if (ix.out.includes(n)) box.push(el('div', { cls: 'hit' }, el('h2', {}, n), el('p', {}, 'In no release of Ubuntu or Debian. It comes from a repository of its own. ', el('a', { href: `${base}/apt/${n}/` }, 'Which one, and for which releases'))));
      if (br) box.push(el('div', { cls: 'hit' }, el('h2', {}, `brew: ${br[0]}`), el('p', {}, `${br[1] ? 'Disabled' : 'Deprecated'} in Homebrew${br[3] ? `, because it ${br[3]}` : ''}. `, el('a', { href: `${base}/${br[2]}` }, 'More')), br[4] ? cmd(`brew install ${br[4]}`) : null));
      const near = w.names.length > 1 ? [] : [...ix.pages, ...ix.out].filter((e) => e !== n && e.includes(n)).sort((a, b) => b.startsWith(n) - a.startsWith(n) || a.length - b.length).slice(0, 10);
      if (near.length && n.length > 1) box.push(el('ul', { cls: 'sug' }, ...near.map((e) => el('li', {}, el('a', { href: `${base}/apt/${e}/` }, e)))));
      if (box.length === n0 && n.length > 1) box.push(el('div', { cls: 'hit' }, el('h2', {}, n), el('p', {}, 'No release of Ubuntu since 14.04 and of Debian since 9 has a package with this name. Check the spelling. If it is right, the package comes from somewhere else: look for the install page of its maker.')));
    }
    if (mine === turn) out.replaceChildren(...box);
  };
  q.oninput = show; // a paste can have several lines, and only the name matters
  q.onpaste = (e) => { const t = e.clipboardData.getData('text'), w = read(t); if (/\s/.test(t.trim())) { e.preventDefault(); q.value = w.names ? w.names.join(' ') : t.replace(/\s+/g, ' ').trim(); show(); } };
  q.onfocus = () => get('index'); const p = new URLSearchParams(location.search).get('q'); if (p) { q.value = p; } if (q.value) show();
};
export const finder = (base) => `<script>${read.toString()};(${run.toString()})(${JSON.stringify(base)})</script>`;
