import test from 'node:test';
import assert from 'node:assert/strict';
const url = process.env.TEST_BOOT_URL, skip = !url && 'no TEST_BOOT_URL'; // a second throwaway database
process.env.DATABASE_URL = url; process.env.PG_MODULE = 'pg'; process.env.REPOS = 'you/other,me/repo'; process.env.SITE = 'demo';
import { generateKeyPairSync, sign } from 'node:crypto';
const { publicKey, privateKey } = generateKeyPairSync('rsa', { modulusLength: 2048 });
const e = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');
const token = () => { const t = Date.now() / 1000, b = `${e({ alg: 'RS256', kid: 'k' })}.${e({ iss: 'https://token.actions.githubusercontent.com', aud: 'site:demo', repository: 'me/repo', ref: 'refs/heads/main', exp: t + 300, nbf: t })}`; return `Bearer ${b}.${sign('sha256', Buffer.from(b), privateKey).toString('base64url')}`; };
test('strangers get nothing; our build can ship code; our schedule runs it; broken code is refused', { skip }, async () => {
  const real = globalThis.fetch; globalThis.fetch = async (u, i) => String(u).includes('jwks') ? Response.json({ keys: [{ kid: 'k', ...publicKey.export({ format: 'jwk' }) }] }) : real(u, i);
  const boot = (await import('../boot.mjs')).default, { sql, close } = await import('../db.mjs');
  const call = (method, path, headers = {}, body) => boot.fetch(new Request('https://f' + path, { method, headers, body }));
  const cron = { 'x-neon-trigger-invocation-id': '1' }, us = { authorization: token() };
  await sql('drop table if exists bundle');
  for (const [m, p] of [['GET', '/'], ['GET', '/export'], ['POST', '/collect'], ['PUT', '/']]) assert.equal((await call(m, p, {}, m === 'GET' ? undefined : 'x')).status, 404);
  assert.equal((await call('PUT', '/', us, 'export default { fetch: () => new Response("v1") }')).status, 200);
  assert.equal(await (await call('POST', '/collect', cron)).text(), 'v1');
  assert.equal((await call('PUT', '/', us, 'export default {')).status, 500);
  assert.equal((await call('PUT', '/', us, 'export default { nothing: 1 }')).status, 500);
  assert.equal(await (await call('GET', '/export', us)).text(), 'v1');
  assert.equal((await call('PUT', '/', us, 'export default { fetch: () => new Response("v2") }')).status, 200);
  assert.equal(await (await call('POST', '/collect', cron)).text(), 'v2');
  globalThis.fetch = real; await close();
});
