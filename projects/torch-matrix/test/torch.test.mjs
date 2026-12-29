import test from 'node:test';
import assert from 'node:assert/strict';
import { wheel, links, fits, demand, cmp } from '../lib.mjs';
test('wheel names', () => {
  assert.deepEqual(wheel('torch-2.6.0+cu124-cp312-cp312-manylinux_2_28_x86_64.whl', 'cu124'), { pkg: 'torch', version: '2.6.0', build: 'cu124', py: '3.12', sys: 'linux' });
  assert.deepEqual(wheel('torch-1.8.0-cp38-cp38-linux_x86_64.whl', 'cu102'), { pkg: 'torch', version: '1.8.0', build: 'cu102', py: '3.8', sys: 'linux' });
  assert.deepEqual(wheel('torch-2.9.0-cp313-cp313t-macosx_11_0_arm64.whl', 'cpu'), { pkg: 'torch', version: '2.9.0', build: 'cpu', py: '3.13t', sys: 'mac' });
  assert.equal(wheel('torch-2.0.0-1-cp38-cp38-manylinux2014_aarch64.whl', 'cpu').sys, 'arm');
  assert.equal(wheel('torch-2.0.1+cpu.cxx11.abi-cp310-cp310-linux_x86_64.whl', 'cpu-cxx11-abi'), null);
  assert.equal(wheel('torch-2.6.0rc1+cu124-cp312-cp312-linux_x86_64.whl', 'cu124'), null);
  assert.deepEqual(links('<a href="/whl/cu124/torch-2.6.0%2Bcu124-cp312-cp312-win_amd64.whl#sha256=ab">x</a>', 'https://e.org/whl/torch/'), [['torch-2.6.0+cu124-cp312-cp312-win_amd64.whl', 'cu124']]);
});
test('demands', () => {
  assert.ok(fits('2.6.0', '==2.6.0+cu124')); assert.ok(fits('2.6.0', '<3,>=2.6')); assert.ok(!fits('2.10.0', '<=2.9.1')); assert.ok(fits('2.8.0', '~=2.8.0')); assert.ok(!fits('2.9.0', '~=2.8.0')); assert.ok(!fits('2.9.1', '!=2.9.*,>=2.1.2')); assert.ok(fits('2.11.0', '>=2.11.0a0')); assert.ok(fits('2.12.0', ''));
  const r = ['torch<2.3,>=2.1; sys_platform == "darwin" and platform_machine == "x86_64"', 'torch>=2.1; sys_platform != "darwin" or platform_machine != "x86_64"'];
  assert.equal(demand(r, 'torch'), '>=2.1'); assert.equal(demand(['torch==2.6.0; python_version < "3.14"', 'torch>=2.9.0; python_version >= "3.14"'], 'torch', { py: '3.14' }), '>=2.9.0');
  assert.equal(demand(['torch>=2.6; extra == "torch"'], 'torch'), null); assert.equal(demand(['torch>=2.6; extra == "torch"'], 'torch', { extra: 'torch' }), '>=2.6'); assert.equal(demand(['torchvision', 'torch (==1.2.0)'], 'torch'), '==1.2.0');
  assert.ok(cmp('2.10.0', '2.9.1') > 0);
});
import { model, args } from '../model.mjs';
import { groups, accepts, spec, demands } from '../reckon.mjs';
import { explain, range, closest } from '../explain.mjs';
import { compatible, line, needs } from '../mcp.mjs';
import { families } from '../lib.mjs';
const py = ['3.10', '3.11', '3.12'], W = { torch: { '2.5.1': { cu121: { linux: py, win: py }, cu124: { linux: py } }, '2.6.0': { cu118: { linux: py }, cu124: { linux: py, win: py }, cu126: { linux: py } }, '2.15.0': { cu134: { linux: ['3.12', '3.14'] } } }, torchvision: { '0.20.1': { cu121: { linux: py, win: py } }, '0.21.0': { cu124: { linux: py, win: ['3.10', '3.11'] }, cu118: { linux: py }, cu126: { linux: py } }, '0.29.2': { cu134: { linux: ['*'] } } }, torchaudio: {} };
const O = { torch: { '2.5.1': { day: '2024-10-29', cuda: '12.4.127', sys: { linux: py }, size: { linux: 900 } }, '2.6.0': { day: '2025-01-29', sys: { linux: py, macintel: [] }, size: {} }, '2.15.0': { day: '2026-10-28', sys: { linux: ['3.12', '3.14'] }, size: {} } }, torchvision: { '0.20.1': { day: '2024-10-29', need: '==2.5.1', sys: { linux: py } }, '0.21.0': { day: '2025-01-29', need: '==2.6.0', sys: { linux: py } }, '0.29.2': { day: '2026-10-28', need: '>=2.14.0', py: '!=3.14.1,>=3.10', sys: { linux: ['*'] } }, '0.11.0': { day: '2021-10-21', need: '==1.10.0', yanked: 'wrong', sys: {} } }, torchaudio: {} };
const M = model(W, { own: O, for: {} });
test('sets and lines', () => {
  assert.deepEqual(M.set('2.6.0', 'cu124', 'linux', '3.12'), [['torch', '2.6.0'], ['torchvision', '0.21.0']]);
  assert.deepEqual(M.set('2.6.0', 'cu124', 'win', '3.12'), [['torch', '2.6.0']]); // torchvision has no file there
  assert.equal(M.set('2.6.0', 'cu124', 'linux', '3.14'), null);
  assert.deepEqual(M.set('2.15.0', 'cu134', 'linux', '3.14'), [['torch', '2.15.0'], ['torchvision', '0.29.2']]); // one file for every Python
  assert.equal(args([['torch', '2.6.0']], 'cu124'), 'torch==2.6.0 --index-url https://download.pytorch.org/whl/cu124');
  assert.equal(args([['torch', '1.12.1']], 'cu116', 'extra'), 'torch==1.12.1+cu116 --extra-index-url https://download.pytorch.org/whl/cu116');
});
test('only lines that passed are shown', () => {
  const t = M.by.get('2.6.0'), k = 'torch==2.6.0 torchvision==0.21.0 --index-url https://download.pytorch.org/whl/cu124 linux ';
  assert.deepEqual(groups(M, {}, t, 'cu124'), []);
  assert.deepEqual(groups(M, { [`${k}3.10`]: ['index', 'd'], [`${k}3.12`]: ['index', 'd'] }, t, 'cu124')[0].where, { linux: py });
  assert.deepEqual(groups(M, { [`${k}3.10`]: ['no', 'd'], [`${k}3.12`]: ['index', 'd'] }, t, 'cu124')[0].where, { linux: ['3.12'] }); // 3.11 unknown until tried
});
test('packages: an old open demand does not count for a later torch', () => {
  const rel = demands({ '0.2': { day: '2023-01-01', need: '>=2.1' }, '0.3': { day: '2025-02-01', need: '==2.6.0' }, '0.4': { day: '2026-01-01', need: '==2.10.0' }, '0.5': { day: '2026-02-01', need: '==2.11.0', yanked: 'x' } });
  assert.equal(accepts(rel, '2.6.0', '2025-01-29').v, '0.3'); assert.equal(accepts(rel, '2.15.0', '2026-10-28'), null); assert.equal(accepts(rel, '2.2.0', '2022-12-01').v, '0.2'); assert.equal(rel.at(-1).v, '0.4');
  assert.equal(spec('>=2.6,<3'), '2.6 or later, below 3'); assert.equal(spec('>=2.11.0a0'), '2.11.0 or later'); assert.equal(range(['3.12', '3.9', '3.10', '3.11', '3.14']), '3.9 to 3.12, 3.14');
});
const D = { day: '2026-12-29', torch: [{ v: '2.15.0', c: '13.2', b: { pypi: { linux: [[['3.12', '3.14'], '0.29.2', 0]] }, cu134: { linux: [[['3.12', '3.14'], '0.29.2', 0]] } } }, { v: '2.6.0', c: '12.4', b: { pypi: { linux: [[py, '0.21.0', 0]] }, cu118: { linux: [[py, '0.21.0', 0]] }, cu124: { linux: [[py, '0.21.0', 0]], win: [[py, '0.21.0', 0]] } } }, { v: '2.5.1', c: '12.4', b: { pypi: { linux: [[py, '0.20.1', 0]] }, cu121: { linux: [[py, '0.20.1', 0]] } } }] };
test('why nothing matches', () => {
  assert.match(explain(D, { text: 'torch==2.6.0', py: '3.14' }).say[0], /no file for Python 3.14/); assert.equal(explain(D, { text: 'torch==2.6.0', py: '3.14' }).fix.v, '2.15.0');
  const r = explain(D, { text: 'pip install torch==2.6.0+cu122', py: '3.12' }); assert.match(r.say[0], /never built for CUDA 12.2/); assert.match(r.fix.cmd, /cu124$/); assert.equal(closest(['cu118', 'cu121', 'cu126'], 'cu124'), 'cu121');
  assert.match(explain(D, { text: 'torch==2.5.9', py: '3.12' }).say[0], /no torch 2.5.9/); assert.match(explain(D, { text: 'torch==2.6.0 torchvision==0.20.1', py: '3.12' }).say[0], /does not belong/); assert.match(explain(D, { text: 'pip install <b>x</b>' }).say[0], /only knows/);
  assert.match(explain(D, { text: 'torch==2.6.0+cu118', py: '3.12' }).say[0], /not on PyPI/);
});
test('assistants', () => {
  assert.equal(compatible(D, { torch: '2.6', cuda: '12.4', python: '3.12', system: 'win' }).sets[0].torchvision, '0.21.0'); assert.match(compatible(D, { cuda: '12.2' }).note, /ever built for CUDA 12.2/);
  assert.match(line(D, { torch: '2.6.0', python: '3.14' }).install, /torch==2\.15\.0/);
  assert.equal(needs({ newest: '2.16.0', packages: { vllm: { name: 'vLLM', releases: [['0.8.5', '==2.6.0', '2025-05-02'], ['0.36.0', '==2.14.0', '2026-12-25']] } } }, 'vLLM', '2.6.0').newest_release_for_your_torch.version, '0.8.5');
});
test('card families', () => { assert.deepEqual(families('For Release 2.12 and 2.13 PyTorch Supports following CUDA Architectures:\n\n| 12.6.3 | Maxwell(5.0), Hopper(9.0) | |\n| 13.0.2 | Turing(7.5), Blackwell(10.0, 12.0+PTX) | |\n\n| CUDA | architectures supported for Linux aarch64 builds |')['2.13'], { cu126: 'Maxwell, Hopper', cu130: 'Turing, Blackwell' }); });
