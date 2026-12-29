// The whole Neon function "peercheck": runs the access for assistants that the site itself carries (mcp.mjs, built every night), so it never needs a new deployment.
const S = process.env.SITE || 'https://simonbot-dev.github.io/peer-check';
let m, at = 0;
export default { async fetch(q) {
  if (process.env.PUBLIC !== 'yes') return new Response('Not available', { status: 404 });
  if (Date.now() - at > 864e5) try { const r = await fetch(`${S}/mcp.mjs`, { signal: AbortSignal.timeout(2e4) }); if (!r.ok) throw new Error(r.status); m = (await import(`data:text/javascript;base64,${Buffer.from(await r.text()).toString('base64')}`)).default; at = Date.now(); } catch { if (!m) return new Response('Try again later', { status: 503 }); at = Date.now() - 828e5; }
  return m.fetch(q);
} };
