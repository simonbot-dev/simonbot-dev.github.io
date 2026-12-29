// Runs in the visitor's browser and in the tests: which line fits, and why pip found nothing. Data: api/matrix.json
// t = {v, day, c: CUDA inside PyPI's Linux files, b: {build: {system: [[Pythons], torchvision, torchaudio, form], ...}}}
export const SYSTEMS = { linux: 'Linux', arm: 'Linux on ARM', win: 'Windows', mac: 'Mac with Apple chip', macintel: 'Mac with Intel chip' };
export const label = (b) => (b === 'pypi' ? 'PyPI' : b === 'cpu' ? 'CPU only' : b === 'xpu' ? 'Intel GPU' : b[0] === 'c' ? `CUDA ${b.slice(2, -1)}.${b.slice(-1)}` : `ROCm ${b.slice(4)}`);
export const ord = (a, b) => { const x = a.split('.').map(Number), y = b.split('.').map(Number); for (let i = 0; i < 3; i++) { const d = (x[i] || 0) - (y[i] || 0); if (d) return d; } return 0; };
export const range = (l) => { const s = [...new Set(l)].sort(ord), out = []; for (const p of s) { const r = out[out.length - 1]; if (r && +r[r.length - 1].split('.')[1] + 1 === +p.split('.')[1]) r.push(p); else out.push([p]); } return out.map((r) => (r.length > 2 ? `${r[0]} to ${r[r.length - 1]}` : r.join(' and '))).join(', '); };
export const command = (v, b, g, tool = 'pip') => { const x = g[3] === 'extra' ? `+${b}` : ''; return `${tool === 'uv' ? 'uv pip' : 'pip'} install torch==${v}${x}${g[1] ? ` torchvision==${g[1]}${x}` : ''}${g[2] ? ` torchaudio==${g[2]}${x}` : ''}${b === 'pypi' ? '' : ` --${g[3] === 'extra' ? 'extra-' : ''}index-url https://download.pytorch.org/whl/${b}${tool === 'uv' && g[3] === 'extra' ? ' --index-strategy unsafe-best-match' : ''}`}`; };
/** Groups of one torch and build that match the chosen system and Python ('' = any). */
export const match = (t, b, sys, py) => Object.entries((t && t.b[b]) || {}).filter(([s]) => !sys || s === sys).flatMap(([s, l]) => l.filter((g) => !py || g[0].includes(py)).map((g) => [s, g]));
export const pythons = (t, sys) => [...new Set(Object.values(t.b).flatMap((x) => Object.entries(x).filter(([s]) => !sys || s === sys).flatMap(([, l]) => l.flatMap((g) => g[0]))))].sort(ord);

/** The build next to the one asked for: the highest below it with the same main number, else the lowest above. */
export const closest = (l, tag) => { const n = (x) => label(x).split(' ')[1], same = l.filter((x) => /^(cu|ro)/.test(x) && x.slice(0, 2) === tag.slice(0, 2) && n(x).split('.')[0] === n(tag).split('.')[0]).sort((a, b) => ord(n(a), n(b))); return same.filter((x) => ord(n(x), n(tag)) <= 0).pop() || same[0]; };
/** What someone typed ("pip install torch==2.1.0+cu118 ...") → why nothing was found and what to type instead. */
export function explain(d, { text = '', sys = 'linux', py = '' }) {
  const all = d.torch, by = (v) => all.find((t) => t.v === v), say = [], S = SYSTEMS[sys];
  const ask = {}; for (const m of text.matchAll(/\b(torchvision|torchaudio|torch)\s*={2,3}\s*([\d.]+)(?:\+([\w.]+))?/gi)) ask[m[1].toLowerCase()] = { v: m[2].replace(/\.$/, ''), tag: m[3] }; 
  const url = /whl\/(?:nightly\/)?(cu\d+|cpu|xpu|rocm[\d.]+)/.exec(text), tag = (ask.torch && ask.torch.tag) || (url && url[1]) || (Object.values(ask).find((x) => x.tag) || {}).tag || null, extra = /--extra-index-url|-f\s|--find-links/.test(text);
  let v = ask.torch && ask.torch.v; if (v && !by(v) && by(`${v}.0`)) v = `${v}.0`;
  const best = (list, b, any) => { if (!any) return best(list, b, 1) || best(list, b, 2); for (const t of list) { const hit = (b ? [b] : ['pypi', ...Object.keys(t.b)]).map((x) => [x, match(t, x, sys, py)[0]]).find((x) => x[1] && (any === 2 || x[1][1][1])); if (hit) return { v: t.v, b: hit[0], g: hit[1][1] }; } return null; };
  const give = (x) => (x ? { v: x.v, b: x.b, cmd: command(x.v, x.b, x.g), py: range(x.g[0]) } : null);
  if (text.trim() && !/torch/i.test(text)) return { say: ['This tool only knows torch, torchvision and torchaudio.'], fix: null };
  if (!v) for (const p of ['torchvision', 'torchaudio']) if (ask[p] && !v) { const k = p === 'torchvision' ? 1 : 2, t = all.find((x) => Object.values(x.b).some((y) => Object.values(y).some((l) => l.some((g) => g[k] === ask[p].v)))); if (t) { v = t.v; say.push(`${p} ${ask[p].v} belongs to torch ${v}.`); } else say.push(`We know no ${p} ${ask[p].v} that goes with a torch release.`); }
  if (!v) { const b = best(all, tag); say.push(ask.torch || Object.keys(ask).length ? '' : 'No version named, so pip looks for the newest one.'); if (py && !best(all, null)) say.push(`No torch release has a file for Python ${py} on ${S}.`); return { say: say.filter(Boolean), fix: give(b || best(all, null)) }; }
  const t = by(v);
  if (v === '1.8.2') return { say: ['torch 1.8.2 was a long-term release that never reached PyPI. It has an address of its own, download.pytorch.org/whl/lts/1.8/, which this site does not read.'], fix: give(best([by('1.8.1')].filter(Boolean), tag) || null) };
  if (!t) { const near = all.reduce((a, x) => (ord(x.v, v) >= 0 ? x : a), all[0]); say.push(`There is no torch ${v}.${near ? ` The closest release after it is ${near.v}.` : ''}`); return { say, fix: give(best([near, ...all], tag) || best(all, null)) }; }
  const old = all.filter((x) => ord(x.v, v) < 0), up = all.filter((x) => ord(x.v, v) > 0).reverse(), near = (b) => best([...up, ...old], b);
  if (py && !pythons(t, '').includes(py)) { const l = pythons(t, ''); say.push(`torch ${v} has no file for Python ${py}. It was built for Python ${range(l)}.`); return { say, fix: give(near(tag) || near(null)), other: `Or keep torch ${v} and use Python ${l[l.length - 1]}.` }; }
  if (!pythons(t, sys).length) { say.push(`torch ${v} has no file for ${S}.`); return { say, fix: give(near(tag) || near(null)) }; }
  if (tag && !t.b[tag]) { const l = Object.keys(t.b).filter((x) => x[0] === 'c' && x !== 'cpu').map((x) => label(x).slice(5)); say.push(`torch ${v} was never built for ${label(tag)}.${l.length ? ` Its CUDA builds are ${l.join(', ')}.` : ''}`); const same = best([t], closest(Object.keys(t.b), tag)) || best([t], null), n = near(tag); return { say, fix: give(same), other: n ? `For ${label(tag)} the closest release is torch ${n.v}.` : '' }; }
  if (tag && !match(t, tag, sys, '').length) { say.push(`The ${label(tag)} build of torch ${v} has no file for ${S}.`); return { say, fix: give(best([t], null)) }; }
  if (py && !match(t, tag || 'pypi', sys, py).length) { say.push(`${tag ? `The ${label(tag)} build of torch ${v}` : `torch ${v} on PyPI`} has no file for Python ${py} on ${S}.`); const o = best([t], null); return { say, fix: give(o || near(tag) || near(null)) }; }
  for (const p of ['torchvision', 'torchaudio']) { const k = p === 'torchvision' ? 1 : 2, a = ask[p]; if (!a) continue; const l = match(t, tag || 'pypi', sys, py).map((x) => x[1][k]).filter(Boolean); if (l.length && !l.includes(a.v)) say.push(`${p} ${a.v} does not belong to torch ${v}. The right one is ${l[0]}.`); else if (!l.length) say.push(`There is no fitting ${p} file in that place for torch ${v}.`); }
  if (ask.torch && ask.torch.tag && !url && !extra) say.push(`Versions with an ending such as +${ask.torch.tag} are not on PyPI. pip has to be told where they are.`);
  if (!say.length) say.push(`These files exist${py ? ` for Python ${py} on ${S}` : ` on ${S}`}. If pip still finds nothing, one of the reasons below applies: a 32-bit Python, a Python inside the environment that is not the one you think, an old pip or an old Linux.`);
  return { say, fix: give(best([t], tag) || best([t], null)) };
}
