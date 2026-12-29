// A public, read-only MCP server in one call. It never touches a database: it answers from a JSON file on the website, so no amount of
// traffic can disturb a collector. Locked until the function's setting PUBLIC is "yes".
const PROTOCOLS = ['2025-11-25', '2025-06-18', '2025-03-26', '2024-11-05'];
const H = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': 'POST, GET, OPTIONS', 'cache-control': 'no-store' };
export const norm = (s) => String(s ?? '').normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
/** tools: [{name, title, description, input (JSON schema properties), required, run(args, load)}]. load(path) fetches and caches JSON from the site. */
export function mcp({ name, title, version = '1.0.0', instructions, site, tools }) {
  const cache = new Map();
  async function load(path) {
    const c = cache.get(path); if (c && Date.now() - c.at < 3600e3) return c.data;
    try { const r = await fetch(`${site}/${path}`, { signal: AbortSignal.timeout(20000) }); if (r.status === 404) return null; if (!r.ok) throw new Error(`data ${r.status}`);
      const data = await r.json(); if (cache.size > 200) cache.clear(); cache.set(path, { data, at: Date.now() }); return data; }
    catch (e) { if (c) { c.at = Date.now() - 3300e3; return c.data; } throw e; }
  }
  const shown = tools.map(({ run, input = {}, required = [], ...t }) => ({ ...t, inputSchema: { type: 'object', properties: input, required, additionalProperties: false }, annotations: { readOnlyHint: true, openWorldHint: false } }));
  async function rpc(m) {
    const ok = (result) => ({ jsonrpc: '2.0', id: m.id, result }), err = (code, message) => ({ jsonrpc: '2.0', id: m?.id ?? null, error: { code, message } });
    if (!m || m.jsonrpc !== '2.0' || typeof m.method !== 'string') return err(-32600, 'Invalid request');
    if (m.id === undefined) return null;
    if (m.method === 'initialize') return ok({ protocolVersion: PROTOCOLS.includes(m.params?.protocolVersion) ? m.params.protocolVersion : PROTOCOLS[0], capabilities: { tools: {} }, serverInfo: { name, title, version }, instructions });
    if (m.method === 'ping') return ok({});
    if (m.method === 'tools/list') return ok({ tools: shown });
    if (m.method !== 'tools/call') return err(-32601, 'Method not found');
    const t = tools.find((x) => x.name === m.params?.name); if (!t) return err(-32602, 'Unknown tool');
    try { const a = m.params.arguments || {}; for (const k of t.required || []) if (a[k] === undefined || a[k] === '') throw new Error(`${k} is missing`);
      const r = await t.run(a, load); return ok({ content: [{ type: 'text', text: JSON.stringify(r) }], structuredContent: r }); }
    catch (e) { return ok({ content: [{ type: 'text', text: `Sorry, that did not work: ${e.message}` }], isError: true }); }
  }
  return { async fetch(req) {
    if (process.env.PUBLIC !== 'yes') return new Response('Not available', { status: 404 });
    if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: H });
    if (req.method !== 'POST') return new Response(`${title} MCP server. Add this address to an AI assistant that supports MCP.`, { status: new URL(req.url).pathname === '/' ? 200 : 405, headers: { ...H, allow: 'POST' } });
    if (Number(req.headers.get('content-length')) > 100000) return new Response('Too large', { status: 413, headers: H });
    let body; try { body = await req.json(); } catch { return Response.json({ jsonrpc: '2.0', id: null, error: { code: -32700, message: 'Parse error' } }, { status: 400, headers: H }); }
    const out = Array.isArray(body) ? (await Promise.all(body.slice(0, 20).map(rpc))).filter(Boolean) : await rpc(body);
    return !out || (Array.isArray(out) && !out.length) ? new Response(null, { status: 202, headers: H }) : Response.json(out, { headers: H });
  } };
}
