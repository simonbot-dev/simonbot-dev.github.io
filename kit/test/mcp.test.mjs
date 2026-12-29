import test from 'node:test';
import assert from 'node:assert/strict';
import { mcp, norm } from '../mcp.mjs';
let down = false, calls = 0; const real = globalThis.fetch;
globalThis.fetch = async (u) => { calls++; return down ? new Response('', { status: 500 }) : String(u) === 'https://s.test/x/api/a.json' ? Response.json({ fee: 5 }) : new Response('', { status: 404 }); };
const app = mcp({ name: 'demo', title: 'Demo', instructions: 'hi', site: 'https://s.test/x', tools: [{ name: 'fee', title: 'Fee', description: 'Fee of a thing', input: { q: { type: 'string' } }, required: ['q'], run: async ({ q }, load) => (await load(`api/${norm(q)}.json`)) || { found: false } }] });
const post = async (body, raw) => { const r = await app.fetch(new Request('https://m/', { method: 'POST', body: raw ?? JSON.stringify(body) })); return [r.status, r.headers.get('content-type')?.includes('json') ? await r.json() : null]; };
const call = async (name, args) => (await post({ jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name, arguments: args } }))[1];
test('locked until switched on', async () => { assert.equal((await post({}))[0], 404); process.env.PUBLIC = 'yes'; });
test('protocol', async () => {
  const [, r] = await post({ jsonrpc: '2.0', id: 0, method: 'initialize', params: { protocolVersion: '2025-06-18' } }); assert.equal(r.result.protocolVersion, '2025-06-18');
  assert.equal((await post({ jsonrpc: '2.0', method: 'notifications/initialized' }))[0], 202);
  const { tools } = (await post({ jsonrpc: '2.0', id: 2, method: 'tools/list' }))[1].result; assert.equal(tools.length, 1); assert.equal(tools[0].run, undefined); assert.deepEqual(tools[0].inputSchema.required, ['q']);
  assert.equal((await post({ jsonrpc: '2.0', id: 3, method: 'nope' }))[1].error.code, -32601); assert.equal((await post(null, '{'))[0], 400); assert.equal((await post([]))[0], 202);
  assert.equal((await call('nope', {})).error.code, -32602);
});
test('answers from the site, keeps going when the site is down, explains missing input', async () => {
  assert.deepEqual((await call('fee', { q: 'Ä' })).result.structuredContent, { fee: 5 }); const n = calls; down = true;
  assert.deepEqual((await call('fee', { q: 'a' })).result.structuredContent, { fee: 5 }); assert.equal(calls, n);
  assert.equal((await call('fee', { q: 'b' })).result.isError, true); down = false;
  assert.deepEqual((await call('fee', { q: 'b' })).result.structuredContent, { found: false }); assert.match((await call('fee', {})).result.content[0].text, /q is missing/);
});
test.after(() => { globalThis.fetch = real; });
