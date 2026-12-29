import test from 'node:test';
import assert from 'node:assert/strict';
import { tools } from '../mcp.mjs';
import { extract } from '../lib/model.mjs';
const maj = (m, all) => ({ m, day: '2024-12-05', first: all[0], last: all.at(-1), all });
const pkg = (name, l) => extract({ name, 'dist-tags': { latest: l.at(-1)[0] }, time: Object.fromEntries(l.map(([v, d]) => [v, d])), versions: Object.fromEntries(l.map(([v, , r]) => [v, { version: v, peerDependencies: { react: r } }])) });
const data = { day: '2026-01-01', pages: ['sel'], partners: { react: { label: 'React', names: ['react', 'react-dom'], majors: [maj(18, ['18.0.0', '18.3.1']), maj(19, ['19.0.0', '19.2.0'])] } }, p: { sel: pkg('sel', [['5.8.0', '2022-01-01', '^18'], ['5.9.0', '2024-12-11', '^18 || ^19']]) } };
const load = async () => data, [supports, check] = tools;
test('assistants: one package', async () => {
  const r = await supports.run({ package: 'sel', partner: 'React' }, load); assert.equal(r.level, 'fine'); assert.deepEqual(r.since, ['5.9.0', '2024-12-11']); assert.match(r.page, /\/p\/sel\/$/);
  assert.equal((await supports.run({ package: 'constructor', partner: 'react' }, load)).found, false);
  await assert.rejects(supports.run({ package: 'sel', partner: 'cobol' }, load)); await assert.rejects(supports.run({ package: 'sel', partner: 'react', major: 42 }, load));
});
test('assistants: a whole project', async () => {
  const r = await check.run({ text: '{"dependencies":{"react":"^18.0.0","sel":"5.8.0","other":"1"}}' }, load); assert.deepEqual(r.target, { react: 19 }); assert.equal(r.needs_newer_version[0].to, '5.9.0'); assert.deepEqual(r.not_followed, ['other']);
  await assert.rejects(check.run({ text: 'x' }, load)); await assert.rejects(check.run({ text: '{"dependencies":{"react":"18"}}', target: { react: 99 } }, load));
});
