// Pages about the software on GitHub's runner images.
import { h, words } from '../../../kit/site.mjs';
import { sec, table } from './look.mjs';
import { TOOLS, toolOf } from './images.mjs';
const w = words('en-US'), { nf, list, date, plural } = w, D = (d) => `<span class="nb">${date(d, { year: 'numeric', month: 'short', day: 'numeric' })}</span>`;
const nameOf = new Map(TOOLS.map(([id, n]) => [id, n]));
/** [{id, name, value, since, sinceKnown, before}] for one image. `since` is the day of the first image with this version. */
export function toolsOf(img) {
  const out = new Map();
  for (const [item, value] of Object.entries(img.hist.now)) {
    const id = toolOf(item); if (!id || out.has(id)) continue;
    const log = img.hist.log.filter(([k]) => k === item), last = log.at(-1), prev = log.length > 1 ? log.at(-2) : null;
    out.set(id, { id, name: nameOf.get(id), item, value, since: last?.[2] || null, known: !!last && last[2] !== img.hist.first, before: prev?.[1] ? { value: prev[1], since: prev[2] } : null, log });
  }
  return [...out.values()].sort((a, b) => TOOLS.findIndex((t) => t[0] === a.id) - TOOLS.findIndex((t) => t[0] === b.id));
}
/** A sentence that belongs to one tool only. t = the tool on the main image, i = that image, url = address maker. */
const NOTES = {
  node: (t, i, url) => `This is what runs when a step calls <code>node</code> without any setup. For another version use <code>actions/setup-node</code>, which finds <a href="${url('runners/tool/cached-node/')}">some versions</a> already waiting.`,
  python: (t, i, url) => `This is the system’s own Python. <code>actions/setup-python</code> switches to one of the <a href="${url('runners/tool/cached-python/')}">versions in the tool cache</a>.`,
  ruby: (t, i, url) => `This is the system’s own Ruby. <code>ruby/setup-ruby</code> can switch to one of the <a href="${url('runners/tool/cached-ruby/')}">versions in the tool cache</a>.`,
  java: () => 'Several versions lie side by side. <code>JAVA_HOME</code> points to the default one, variables such as <code>JAVA_HOME_17_X64</code> to the others.',
  'docker-compose': () => 'It is the plugin, called as <code>docker compose</code> with a space. Scripts that still write <code>docker-compose</code> with a hyphen fail where only the plugin is installed.',
  chromedriver: (t, i) => { const c = i.tools.find((x) => x.id === 'chrome'); return c ? `ChromeDriver has to fit the Chrome beside it. On ${h(i.slug)} that is Chrome ${h(c.value)}, ${c.value.split('.')[0] === t.value.split('.')[0] ? 'the same main version, so the two work together' : 'another main version, so check before you use them together'}.` : ''; },
  edge: (t, i) => { const k = Object.keys(i.hist.now).find((x) => /edge (web)?driver/i.test(x)); return k ? `The matching driver for tests, ${h(k)}, is installed too, in version ${h(i.hist.now[k])}.` : ''; },
  chrome: () => 'For tests that must not change with every image, install a fixed “Chrome for Testing” instead.',
  gh: () => 'It needs a token to do anything: set <code>GH_TOKEN: ${{ github.token }}</code> in the step.',
  dotnet: () => 'All of these are installed side by side. A <code>global.json</code> in your repository decides which one is used.',
  xcode: () => 'Switch between them with <code>xcode-select</code>. The versions change with nearly every image, so name the one you need.',
  mysql: () => 'The server is installed but switched off. Start it in a step of your own.', postgresql: () => 'The server is installed but switched off. Start it in a step of your own.',
};
const short = (v) => (v.length > 64 ? v.replace(/, /g, ', ') : v);
const mainLabel = (i) => i.labels.find((l) => l.endsWith('-latest')) || i.labels[0];
export const slugOf = (i) => mainLabel(i);
const rank = (i) => (i.slug.endsWith('-latest') ? 0 : 10) + ['ubuntu', 'windows', 'macos', 'xcode'].findIndex((x) => i.slug.startsWith(x));
export function runnerPages(s, data, { day }) {
  const all = Object.values(data.images).filter((i) => i.hist?.last).map((i) => ({ ...i, slug: slugOf(i), tools: toolsOf(i) })).sort((a, b) => rank(a) - rank(b) || (a.slug < b.slug ? 1 : -1)), url = (p) => s.url(p), bySlug = new Map(all.map((i) => [i.slug, i])), made = [], crumbs = [['Runner software', 'runners/']];
  const since = (t, i) => (t.known ? D(t.since) : `before ${D(i.hist.first)}`), plain = (t) => (t.id === 'java' ? `Java ${(t.value.split(', ').find((v) => /default/.test(v)) || t.value.split(', ')[0]).split('.')[0]}` : `${t.name} ${t.value.split(', ').at(-1)}`);
  const nodeOf = (i) => i.tools.find((t) => t.id === 'node')?.value;
  // one page per image
  for (const i of all) {
    const latest = i.labels.filter((l) => /-latest/.test(l)), n = i.tools, fresh = n.filter((t) => t.known && t.before).sort((a, b) => (a.since < b.since ? 1 : -1)).slice(0, 14), key = ['node', 'python', 'java', 'docker'].map((id) => n.find((t) => t.id === id)).filter(Boolean);
    const others = Object.keys(i.hist.now).filter((k) => !toolOf(k) && !/^cached /i.test(k));
    const moved = data.labels.filter(([l, , , first]) => !first && i.labels.includes(l));
    const title = `${i.slug}: software and versions on the ${i.name} runner`.slice(0, 90);
    s.page(`runners/${i.slug}/`, { title, crumbs, desc: `What is installed on GitHub’s ${i.slug} runner (${i.name}): ${key.map(plain).join(', ')} and more, with the day each version arrived.`.slice(0, 300),
      body: `<h1>${h(i.slug)}</h1><p class="lead">${latest.length ? `<b>${h(latest[0])}</b> is ${h(i.name)} today.` : `This is GitHub’s ${h(i.name)} runner for ${h(i.arch)}.`} ${key.length ? `It comes with ${list(key.map((t) => h(plain(t))))}.` : ''}</p><p class="note">From GitHub’s list for the image of ${D(i.hist.last)}, version ${h(i.hist.image)}. Labels: ${i.labels.map((l) => `<code>${h(l)}</code>`).join(' ')}. Processor: ${h(i.arch)}.${moved.map(([l, name, d]) => ` ${h(l)} moved to ${h(name)} on ${date(d)}.`).join('')}</p>
${sec('Tools', table(['Tool', 'Version', 'Since the image of'], n.map((t) => [{ h: `<a href="${url(`runners/tool/${t.id}/`)}">${h(t.name)}</a>` }, { h: h(short(t.value)), c: 'v' }, { h: since(t, i), l: 'since' }])))}
${fresh.length ? sec('Changed most recently', table(['Tool', 'Before', 'Now', 'Since'], fresh.map((t) => [h(t.name), { h: h(short(t.before.value)), c: 'v', l: 'Before:' }, { h: h(short(t.value)), c: 'v', l: 'Now:' }, { h: D(t.since), l: 'Since' }]))) : ''}
${others.length ? sec('Also installed', `<p>${plural(others.length, 'more item')} from GitHub’s list, without a history here.</p><ul class="cols">${others.sort((a, b) => a.localeCompare(b, 'en')).map((k) => `<li>${h(k)} <span class="note m">${h(i.hist.now[k].split(', ').at(-1).slice(0, 24))}</span></li>`).join('')}</ul>`) : ''}` });
    made.push(i);
  }
  // one page per tool that is on several images and changes
  const tools = [];
  for (const [id, name] of TOOLS) {
    const on = all.map((i) => [i, i.tools.find((t) => t.id === id)]).filter(([, t]) => t), off = all.filter((i) => !on.some(([x]) => x === i)); if (!on.length) continue;
    const ub = on.find(([i]) => i.slug === 'ubuntu-latest'), win = on.find(([i]) => i.slug === 'windows-latest'), mac = on.find(([i]) => i.slug === 'macos-latest'), main = ub || win || mac || on[0], hist = main[1].log.filter(([, v]) => v).slice(-14).reverse();
    const yearly = main[1].log.filter(([, v, d]) => v && d !== main[0].hist.first && (Date.parse(day) - Date.parse(d)) / 864e5 <= 365).length, cache = id.startsWith('cached-'), setup = { 'cached-node': 'actions/setup-node', 'cached-python': 'actions/setup-python', 'cached-go': 'actions/setup-go', 'cached-ruby': 'ruby/setup-ruby', 'cached-pypy': 'actions/setup-python' }[id];
    const kinds = new Set(on.map(([, t]) => t.value)).size, title = cache ? `${name} on GitHub runners: preinstalled versions` : `${name} version on ubuntu-latest, windows-latest and macos-latest`;
    s.page(`runners/tool/${id}/`, { title: title.slice(0, 90), crumbs, index: on.length >= 2 && hist.length >= 2, desc: `${name} on GitHub’s hosted runners: ${[ub, win, mac].filter(Boolean).map(([i, t]) => `${i.slug} has ${t.value.split(', ').at(-1)}`).join(', ') || `on ${plural(on.length, 'image')}`}. All images, with the day each version arrived.`.slice(0, 300),
      body: `<h1>${h(name)} on GitHub runners</h1><p class="lead">${main[0].slug === 'ubuntu-latest' ? '' : 'It is not on ubuntu-latest. '}${[ub, win, mac].filter(Boolean).map(([i, t]) => `<b>${h(i.slug)}</b> has ${t.value.includes(', ') ? `${plural(t.value.split(', ').length, 'version')}, the last one ${h(t.value.split(', ').at(-1))}` : h(t.value)}`).join('. ') || `Only ${list(on.map(([i]) => h(i.name)))} ${on.length === 1 ? 'has' : 'have'} it`}.</p>${NOTES[id]?.(main[1], main[0], url) ? `<p>${NOTES[id](main[1], main[0], url)}</p>` : ''}${setup ? `<p>These versions wait in the tool cache. <code>${setup}</code> takes one of them without a download when your workflow asks for a matching version. Any other version is fetched first.</p>` : ''}
${sec('Every image', table(['Image', 'Version', 'Since'], on.map(([i, t]) => [{ h: `<a class="m" href="${url(`runners/${i.slug}/`)}">${h(i.slug)}</a> <span class="note">${h(i.name)}</span>` }, { h: h(short(t.value)), c: 'v' }, { h: t.known ? D(t.since) : `before ${D(i.hist.first)}` }])))}${off.length ? sec('Not installed on', `<p>${list(off.map((i) => `<code>${h(i.slug)}</code>`))}.</p>`) : ''}
${hist.length > 1 ? sec(`History on ${h(main[0].slug)}`, `${table(['Version', 'First image with it'], hist.map(([, v, d]) => [{ h: h(short(v)), c: 'v' }, d === main[0].hist.first ? `before ${D(d)}` : D(d)]))}<p class="note">${h(main[0].name)}, from the software lists GitHub publishes with its images. An image reaches all runners within some days of its date.</p>`) : ''}
<p>${kinds === 1 && on.length > 1 ? `All ${nf(on.length)} images that have it carry the same version.` : on.length > 1 ? `Across the ${nf(on.length)} images that have it there are ${nf(kinds)} different states, so a workflow that must behave the same everywhere should set the version itself.` : 'Workflows for other systems have to install it themselves.'}${yearly > 1 ? ` On ${h(main[0].slug)} it changed ${nf(yearly)} times in the last twelve months.` : ''}</p>` });
    tools.push({ id, name, main, n: on.length });
  }
  // what is different after the move from one Ubuntu to the next
  const u24 = all.find((i) => i.name === 'Ubuntu 24.04'), u26 = all.find((i) => i.name === 'Ubuntu 26.04'); let move = null;
  if (u24 && u26) {
    const a = u24.hist.now, b = u26.hist.now, gone = Object.keys(a).filter((k) => !(k in b)), came = Object.keys(b).filter((k) => !(k in a)), both = u24.tools.map((t) => [t, u26.tools.find((x) => x.id === t.id)]).filter(([x, y]) => y && x.value !== y.value), isLatest = u26.labels.includes('ubuntu-latest');
    s.page('runners/ubuntu-24.04-to-26.04/', { title: 'ubuntu-latest from 24.04 to 26.04: what is gone and what changed', crumbs, desc: `Compared package by package: ${gone.length} items of the Ubuntu 24.04 runner are missing on 26.04, ${both.length} tools have another version. Updated with every image.`,
      body: `<h1>From ubuntu-24.04 to ubuntu-26.04</h1><p class="lead">${isLatest ? 'ubuntu-latest is Ubuntu 26.04 now.' : 'ubuntu-latest is still Ubuntu 24.04.'} Compared with 24.04, <b>${nf(gone.length)} items are missing</b> and ${plural(both.length, 'common tool')} ${both.length === 1 ? 'has' : 'have'} another version.</p><p>If a workflow broke with the change, look in the first list. The quick way back is <code>runs-on: ubuntu-24.04</code>, the lasting one is to install what is missing yourself.</p>
${sec('Missing on 26.04', gone.length ? `<ul class="cols">${gone.sort((x, y) => x.localeCompare(y, 'en')).map((k) => `<li>${h(k)} <span class="note m">${h(a[k].slice(0, 28))}</span></li>`).join('')}</ul>` : '<p>Nothing.</p>')}
${sec('Other version', table(['Tool', 'ubuntu-24.04', 'ubuntu-26.04'], both.map(([x, y]) => [`<a href="${url(`runners/tool/${x.id}/`)}">${h(x.name)}</a>`, { h: h(short(x.value)), c: 'v', l: '24.04:' }, { h: h(short(y.value)), c: 'v', l: '26.04:' }])))}
${came.length ? sec('New on 26.04', `<ul class="cols">${came.sort((x, y) => x.localeCompare(y, 'en')).map((k) => `<li>${h(k)} <span class="note m">${h(b[k].slice(0, 28))}</span></li>`).join('')}</ul>`) : ''}<p class="note">From GitHub’s own lists for the images of ${D(u24.hist.last)} and ${D(u26.hist.last)}. A tool that was only renamed in the list can show up as missing and as new.</p>` });
    move = { gone: gone.length, both: both.length };
  }
  s.page('runners/', { title: 'Software on GitHub’s runners: versions on every image', desc: `What is installed on ubuntu-latest, windows-latest, macos-latest and ${all.length - 3} other GitHub runner images, with the day each version arrived.`,
    body: `<h1>Software on GitHub’s runners</h1><p class="lead">${['ubuntu-latest', 'windows-latest', 'macos-latest'].map((l) => bySlug.get(l)).filter(Boolean).map((i) => `<b>${h(i.slug)}</b> is ${h(i.name)}${nodeOf(i) ? ` with Node.js ${h(nodeOf(i))}` : ''}`).join(', ')}.</p><p>GitHub publishes a list with every new image, but only the current one is easy to find. We read all of them of the last two years, so you can see since when a version is there.</p>${move ? `<p><a href="${url('runners/ubuntu-24.04-to-26.04/')}">What changes from ubuntu-24.04 to ubuntu-26.04</a>: ${nf(move.gone)} items gone, ${plural(move.both, 'tool')} with another version.</p>` : ''}
${sec('Images', table(['Label', 'System', 'Processor', 'Node.js', 'Python', 'Newest list'], all.map((i) => [{ h: `<a class="m" href="${url(`runners/${i.slug}/`)}">${h(i.slug)}</a>` }, h(i.name), { h: h(i.arch), l: 'Processor:' }, { h: h(nodeOf(i) || '–'), c: 'v', l: 'Node.js' }, { h: h(i.tools.find((t) => t.id === 'python')?.value || '–'), c: 'v', l: 'Python' }, { h: D(i.hist.last), l: 'List of' }])))}
${sec('By tool', `<ul class="cols">${tools.map((t) => `<li><a href="${url(`runners/tool/${t.id}/`)}">${h(t.name)}</a> <span class="note m">${h(t.main[1].value.split(', ').at(-1).slice(0, 18))}</span></li>`).join('')}</ul><p class="note">The number is the one on ubuntu-latest, or on the first image that has the tool.</p>`)}` });
  return { images: all, tools, move };
}
