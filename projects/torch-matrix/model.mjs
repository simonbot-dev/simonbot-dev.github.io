// From the two files in data/ to one record per torch version. Used by the build, by the line tests and by the assistants' access.
import { cmp, nums, minor, newest, fits } from './lib.mjs';
export const INDEX = 'https://download.pytorch.org/whl/';
export const SYS = { linux: 'Linux', arm: 'Linux on ARM', win: 'Windows', winarm: 'Windows on ARM', mac: 'Mac (Apple chip)', macintel: 'Mac (Intel)' };
// CUDA inside the Linux files on PyPI where the release's own metadata does not say. Source: https://pytorch.org/get-started/previous-versions/
const DEFAULT_CUDA = [['1.2', '1.2', '10.0'], ['1.3', '1.4', '10.1'], ['1.5', '1.12', '10.2'], ['2.0', '2.0', '11.7'], ['2.1', '2.1', '12.1']];
// Before torchvision 0.3 no release names its torch. Same source.
const EARLY = { torchvision: { '1.0.0': '0.2.1', '1.0.1': '0.2.2' } };

export const cuda = (b) => (/^cu\d+$/.test(b) ? `${b.slice(2, -1)}.${b.slice(-1)}` : null), rocm = (b) => (b.startsWith('rocm') ? b.slice(4) : null);
export const buildName = (b) => (b === 'pypi' ? 'PyPI default' : b === 'cpu' ? 'CPU only' : b === 'xpu' ? 'Intel GPU' : cuda(b) ? `CUDA ${cuda(b)}` : `ROCm ${rocm(b)}`);
const kind = (b) => ['pypi', 'cu', 'ro', 'xp', 'cp'].findIndex((k) => b.startsWith(k));
/** pypi, then CUDA newest first, ROCm newest first, Intel, CPU. */
export const builds = (l) => [...l].sort((a, b) => kind(a) - kind(b) || cmp(cuda(b) || rocm(b) || '0', cuda(a) || rocm(a) || '0'));
export const pyShort = (l) => { // 3.9, 3.10, 3.11, 3.13 → "3.9 to 3.11, 3.13"
  const x = l.filter((p) => /^\d\.\d+$/.test(p)).sort(cmp), runs = []; for (const p of x) { const r = runs.at(-1), q = r?.at(-1); if (q && nums(q)[0] === nums(p)[0] && nums(q)[1] + 1 === nums(p)[1]) r.push(p); else runs.push([p]); }
  return runs.map((r) => (r.length > 2 ? `${r[0]} to ${r.at(-1)}` : r.join(', '))).join(', ');
};

export function model(wheels, pypi) {
  const own = pypi.own, stable = (p) => Object.keys(own[p]).filter((v) => !own[p][v].yanked);
  const files = (p, v, b) => (b === 'pypi' ? own[p][v]?.sys : wheels[p]?.[v]?.[b]) || null;
  const runs = (p, v, b, sys, py) => { const l = files(p, v, b)?.[sys]; return !!l && (l.includes(py) || (l.includes('*') && !py.endsWith('t') && (!own[p][v]?.py || fits(`${py}.99`, own[p][v].py)))); };
  const versions = newest(new Set([...Object.keys(wheels.torch), ...stable('torch')])).filter((v) => nums(v)[0] >= 1 && own.torch[v]); // a few unfinished ".post2" builds never reached PyPI
  /** Releases of torchvision or torchaudio made for this torch, newest first. Where a release names no torch, the one that came out the same day counts. */
  const partners = (p, v) => EARLY[p]?.[v] ? [EARLY[p][v]] : newest(stable(p)).filter((x) => { const { need, day } = own[p][x]; return need ? fits(v, need) : day === own.torch[v]?.day; });
  const torch = versions.map((v) => {
    const o = own.torch[v], t = { v, minor: minor(v), day: o?.day || null, size: o?.size || {}, glibc: o?.glibc, macos: o?.macos, macosMax: o?.macosMax, vision: partners('torchvision', v), audio: partners('torchaudio', v), builds: {} };
    t.pypiCuda = o?.cuda ? minor(o.cuda) : DEFAULT_CUDA.find(([a, b]) => cmp(minor(v), a) >= 0 && cmp(minor(v), b) <= 0)?.[2] || null; t.pypiCudaFull = o?.cuda || null;
    for (const b of builds([...(o ? ['pypi'] : []), ...Object.keys(wheels.torch[v] || {})])) {
      const sys = files('torch', v, b); if (!sys || !Object.keys(sys).length) continue;
      const pick = (p, l) => l.find((x) => Object.keys(files(p, x, b) || {}).length) || null;
      t.builds[b] = { sys, vision: pick('torchvision', t.vision), audio: pick('torchaudio', t.audio) };
    }
    t.pys = [...new Set(Object.values(t.builds).flatMap((b) => Object.values(b.sys).flat()))].sort(cmp); return t;
  }).filter((t) => Object.keys(t.builds).length);
  const by = new Map(torch.map((t) => [t.v, t]));
  /** The packages of one install line: [[name, version], ...]; null when torch itself has no file there. */
  const set = (v, b, sys, py) => { const x = by.get(v)?.builds[b]; if (!x || !runs('torch', v, b, sys, py)) return null; return [['torch', v], ...(x.vision && runs('torchvision', x.vision, b, sys, py) ? [['torchvision', x.vision]] : []), ...(x.audio && runs('torchaudio', x.audio, b, sys, py) ? [['torchaudio', x.audio]] : [])]; };
  return { torch, by, set, runs, own, wheels, pypi };
}
/** Arguments after "pip install". form: 'index' = only PyTorch's index, 'extra' = that index beside PyPI. */
export const args = (set, b, form = 'index') => (b === 'pypi' ? set.map(([p, v]) => `${p}==${v}`).join(' ') : form === 'extra' ? `${set.map(([p, v]) => `${p}==${v}+${b}`).join(' ')} --extra-index-url ${INDEX}${b}` : `${set.map(([p, v]) => `${p}==${v}`).join(' ')} --index-url ${INDEX}${b}`);
