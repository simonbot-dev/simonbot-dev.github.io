// Which software is on GitHub's runner images, and since which image? Source: the lists GitHub publishes with every image (repository actions/runner-images, MIT licence).
import { gql, batch, str } from './github.mjs';
const REPO = ['actions', 'runner-images'];
/** The table "Available Images" in the README: [{name, arch, labels, file}]. */
export function images(readme) {
  const link = new Map([...readme.matchAll(/^\[([^\]]+)\]:\s*\S*?\/blob\/main\/(images\/[\w./-]+Readme\.md)\s*$/gim)].map((m) => [m[1].toLowerCase(), m[2]])), out = [];
  for (const l of readme.split('\n')) {
    const c = l.split('|').map((x) => x.trim()); if (c.length < 6) continue;
    const labels = [...c[3].matchAll(/`([a-z0-9.-]+)`/g)].map((m) => m[1]), file = link.get(c[4].replace(/^\[|\]$/g, '').toLowerCase());
    if (labels.length && file) out.push({ name: c[1].replace(/<br>.*$/, '').replace(/!\[.*$/, '').trim(), arch: c[2], labels, file });
  }
  return out;
}
const HEAD = /^(#{2,4})\s+(.+?)\s*$/, VERSION = /\d+(?:\.\d+)+|\b\d+\b/;
/** The software list of one image: {os, version, day, items: {'Node.js': '24.24.0', 'Cached Tools / Go': '1.25.14, 1.26.12'}}. */
export function software(md) {
  const os = md.match(/^- OS Version:\s*(.+)$/m)?.[1].trim() || '', version = md.match(/^- Image Version:\s*(\S+)/m)?.[1] || '', items = {}; let h2 = '', h3 = '', h4 = '', code = false;
  const put = (k, v) => { v = v.trim(); if (!k || !v || k.length > 60 || v.length > 400) return; v = v.replace(/-\d+ubuntu[\w.~+]*$/i, ''); items[k] = items[k] && items[k] !== v ? `${items[k]}, ${v}` : v; };
  for (const l of md.split(/\r?\n/)) {
    if (l.startsWith('```')) { code = !code; continue; } if (code) continue;
    const h = l.match(HEAD); if (h) { if (h[1].length === 2) [h2, h3, h4] = [h[2], '', '']; else if (h[1].length === 3) [h3, h4] = [h[2], '']; else h4 = h[2]; continue; }
    if (!/installed software/i.test(h2) || /environment variables|notes?$|apt packages|simulators|installed sdks/i.test(h4 || h3)) continue;
    const cached = /^cached tools$/i.test(h3) && h4;
    if (l.startsWith('- ')) {
      const t = l.slice(2).replace(/\s+-\s+available .*$/i, '').replace(/`/g, '').trim();
      if (cached) { const v = t.match(/^\d[\w.+-]*/)?.[0]; if (v) put(`Cached ${h4}`, v); continue; }
      const c = t.match(/^([^:]{2,60}):\s+(.+)$/), s = t.match(/^(.*?)\s+(v?\d[\w.+~:()-]*)(?:\s.*)?$/);
      if (/^vcpkg/i.test(t)) continue; // only a commit
      if (c && VERSION.test(c[2])) put(c[1], c[2]); else if (s) put(s[1].replace(/\s*\((?:Homebrew|build from).*$/, ''), s[2]);
    } else if (l.startsWith('|') && !/^\|[\s|:-]+\|?\s*$/.test(l)) {
      const c = l.split('|').slice(1, -1).map((x) => x.trim()); if (/^(version|name|package name|tool name)$/i.test(c[0])) continue;
      if (/^java$/i.test(h3) && /^\d/.test(c[0])) put('Java', c[0].replace(/\s*\(default\)/, '*').split('+')[0] + (/default/.test(c[0]) ? ' (default)' : ''));
      else if (/^xcode$/i.test(h3) && /^\d/.test(c[0])) put('Xcode', c[0]);
      else if (/^(web servers|android)$/i.test(h3) && c[1]) put(/^android$/i.test(h3) && !/android|google|ndk/i.test(c[0]) ? `Android ${c[0]}` : c[0], c[1].replace(/<br>/g, ', '));
    }
  }
  return { os, version, day: /^20\d{6}/.test(version) ? `${version.slice(0, 4)}-${version.slice(4, 6)}-${version.slice(6, 8)}` : null, items };
}
/** Tools people look for, under one name on every image. */
export const TOOLS = [
  ['node', 'Node.js', /^node(\.js)?$/i], ['npm', 'npm', /^npm$/i], ['yarn', 'Yarn', /^yarn$/i], ['python', 'Python', /^python3?$/i], ['pip', 'pip', /^pip3?$/i], ['pipx', 'pipx', /^pipx$/i], ['go', 'Go', /^go$/i], ['ruby', 'Ruby', /^ruby$/i], ['java', 'Java', /^java$/i], ['dotnet', '.NET SDK', /^\.net core sdk$/i], ['php', 'PHP', /^php$/i], ['composer', 'Composer', /^composer$/i],
  ['rust', 'Rust', /^rust$/i], ['rustup', 'rustup', /^rustup$/i], ['kotlin', 'Kotlin', /^kotlin$/i], ['swift', 'Swift', /^swift$/i], ['julia', 'Julia', /^julia$/i], ['perl', 'Perl', /^perl$/i], ['gcc', 'GCC', /^(gnu c\+\+|gcc)$/i], ['clang', 'Clang', /^clang(\/llvm)?$/i], ['ghc', 'GHC', /^ghc$/i], ['bash', 'Bash', /^bash$/i], ['powershell', 'PowerShell', /^powershell( core)?$/i],
  ['docker', 'Docker', /^docker( server)?$/i], ['docker-compose', 'Docker Compose', /^docker compose( v2)?$/i], ['buildx', 'Docker Buildx', /^docker-buildx$/i], ['podman', 'Podman', /^podman$/i], ['kubectl', 'kubectl', /^kubectl$/i], ['helm', 'Helm', /^helm$/i], ['kind', 'kind', /^kind$/i], ['minikube', 'minikube', /^minikube$/i],
  ['git', 'Git', /^git$/i], ['git-lfs', 'Git LFS', /^git[ -]lfs$/i], ['gh', 'GitHub CLI', /^github cli$/i], ['aws', 'AWS CLI', /^aws cli$/i], ['azure', 'Azure CLI', /^azure cli$/i], ['gcloud', 'Google Cloud CLI', /^google cloud (cli|sdk)$/i],
  ['cmake', 'CMake', /^cmake$/i], ['ninja', 'Ninja', /^ninja$/i], ['gradle', 'Gradle', /^gradle$/i], ['maven', 'Maven', /^(apache )?maven$/i], ['ant', 'Ant', /^(apache )?ant$/i], ['bazel', 'Bazel', /^bazel$/i], ['chrome', 'Google Chrome', /^google chrome$/i], ['chromedriver', 'ChromeDriver', /^chrome ?driver$/i], ['firefox', 'Firefox', /^mozilla firefox$/i], ['geckodriver', 'geckodriver', /^geckodriver$/i], ['edge', 'Microsoft Edge', /^microsoft edge$/i], ['selenium', 'Selenium server', /^selenium server$/i],
  ['postgresql', 'PostgreSQL', /^postgresql$/i], ['mysql', 'MySQL', /^mysql$/i], ['sqlite', 'SQLite', /^sqlite3?$/i], ['nginx', 'nginx', /^nginx$/i], ['openssl', 'OpenSSL', /^openssl$/i], ['jq', 'jq', /^jq$/i], ['yq', 'yq', /^yq$/i], ['zstd', 'zstd', /^zstd$/i], ['ansible', 'Ansible', /^ansible$/i], ['packer', 'Packer', /^packer$/i], ['terraform', 'Terraform', /^terraform$/i], ['homebrew', 'Homebrew', /^homebrew$/i], ['ndk', 'Android NDK', /^(android )?ndk$/i], ['xcode', 'Xcode', /^xcode$/i], ['cocoapods', 'CocoaPods', /^cocoapods$/i], ['fastlane', 'fastlane', /^fastlane$/i],
  ['cached-node', 'Node.js (tool cache)', /^cached node\.?js$/i], ['cached-python', 'Python (tool cache)', /^cached python$/i], ['cached-go', 'Go (tool cache)', /^cached go$/i], ['cached-ruby', 'Ruby (tool cache)', /^cached ruby$/i], ['cached-pypy', 'PyPy (tool cache)', /^cached pypy$/i],
];
export const toolOf = (name) => TOOLS.find(([, , re]) => re.test(name))?.[0] || null;
/** Adds one published list to the history of an image. hist: {now: {item: version}, log: [[item, version, image day]], where version null means removed, days: [first, last]}. Older lists than the last one are ignored. */
export function remember(hist, list) {
  if (!list.day || !Object.keys(list.items).length) return hist; hist ||= { now: {}, log: [], first: list.day, last: null };
  if (hist.last && list.day <= hist.last) return hist;
  const n = Object.keys(list.items).length, had = Object.keys(hist.now).length; if (had && n < had * 0.6) return hist; // half a list is a mistake in reading, not a change
  for (const [k, v] of Object.entries(list.items)) if (hist.now[k] !== v && (toolOf(k) || (hist.last && !(k in hist.now)))) hist.log.push([k, v, list.day]); // every version of the tools people look for, for the rest only when it came
  for (const k of Object.keys(hist.now)) if (!(k in list.items)) hist.log.push([k, null, list.day]);
  return { ...hist, now: list.items, os: list.os, image: list.version, last: list.day };
}
/** old: yesterday's {images: {file: {name, arch, labels, hist}}}. The first time, two years of lists are read from the repository's history. */
export async function lookImages(old, day) {
  const text = async (exprs) => { const out = {}; for (let i = 0; i < exprs.length; i += 25) { const d = await gql(`{repository(owner:"${REPO[0]}",name:"${REPO[1]}"){${exprs.slice(i, i + 25).map((e, j) => `f${j}:object(expression:${str(e)}){...on Blob{text}}`).join(' ')}}}`); exprs.slice(i, i + 25).forEach((e, j) => { out[e] = d.repository[`f${j}`]?.text || null; }); } return out; };
  const list = images((await text(['HEAD:README.md']))['HEAD:README.md'] || ''); if (list.length < 6) throw new Error(`only ${list.length} runner images found`);
  const now = await text(list.map((i) => `HEAD:${i.file}`)), out = {};
  for (const i of list) {
    let hist = old?.[i.file]?.hist;
    if (!hist) {
      const d = await gql(`{repository(owner:"${REPO[0]}",name:"${REPO[1]}"){defaultBranchRef{target{...on Commit{history(first:100,path:${str(i.file)},since:"${new Date(Date.parse(day) - 730 * 864e5).toISOString()}"){nodes{oid}}}}}}}`);
      const ids = d.repository.defaultBranchRef.target.history.nodes.map((n) => `${n.oid}:${i.file}`).reverse(), t = await text(ids);
      for (const e of ids) if (t[e]) hist = remember(hist, software(t[e]));
    }
    const s = now[`HEAD:${i.file}`]; hist = s ? remember(hist, software(s)) : hist; if (hist) out[i.file] = { ...i, hist };
  }
  return out;
}
/** Labels like ubuntu-latest move to another image from time to time. log: [[label, image name, day]]. */
export function labels(images, log = [], day) {
  const now = new Map(log.map(([l, n]) => [l, n]));
  for (const i of Object.values(images)) for (const l of i.labels) if (now.get(l) !== i.name) log.push([l, i.name, day, now.has(l) ? 0 : 1]);
  return log;
}
