import test from 'node:test';
import assert from 'node:assert/strict';
import { generateKeyPairSync, sign } from 'node:crypto';
import { fromOurRepo } from '../oidc.mjs';
const { publicKey, privateKey } = generateKeyPairSync('rsa', { modulusLength: 2048 }), other = generateKeyPairSync('rsa', { modulusLength: 2048 }).privateKey;
const e = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');
const good = { iss: 'https://token.actions.githubusercontent.com', aud: 'site:demo', repository: 'me/repo', ref: 'refs/heads/main', exp: 2000, nbf: 900 };
const jwt = (c, key = privateKey, alg = 'RS256') => { const b = `${e({ alg, kid: 'k' })}.${e(c)}`; return `Bearer ${b}.${sign('sha256', b, key).toString('base64url')}`; };
const opt = { repos: ['x/y', 'me/repo'], site: 'demo', now: 1000, getKeys: async () => [{ kid: 'k', ...publicKey.export({ format: 'jwk' }) }] };
test('only our repository, main branch, valid signature, in time', async () => {
  assert.equal(await fromOurRepo(jwt(good), opt), true);
  for (const bad of [{ repository: 'evil/repo' }, { aud: 'x' }, { iss: 'https://evil' }, { ref: 'refs/pull/1/merge' }, { exp: 999 }]) assert.equal(await fromOurRepo(jwt({ ...good, ...bad }), opt), false, JSON.stringify(bad));
  assert.equal(await fromOurRepo(jwt(good, other), opt), false);
  assert.equal(await fromOurRepo(jwt(good, privateKey, 'none'), opt), false);
  assert.equal(await fromOurRepo(null, opt), false); assert.equal(await fromOurRepo('Bearer x', opt), false);
  assert.equal(await fromOurRepo(jwt(good), { ...opt, repos: [] }), false);
});
