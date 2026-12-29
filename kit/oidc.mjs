// GitHub Actions proves who it is with a short-lived token signed by GitHub, so no secret has to be stored anywhere.
const ISS = 'https://token.actions.githubusercontent.com';
const b64 = (s) => Buffer.from(s, 'base64url');
let keys, keysAt = 0;
const jwks = async () => {
  if (!keys || Date.now() - keysAt > 3600e3) { keys = (await (await fetch(`${ISS}/.well-known/jwks`, { signal: AbortSignal.timeout(10000) })).json()).keys; keysAt = Date.now(); }
  return keys;
};
/** True only for a workflow on the main branch of one of our repositories that asked for this very site. */
export async function fromOurRepo(auth, { repos = (process.env.REPOS || '').split(',').filter(Boolean), site = process.env.SITE, getKeys = jwks, now = Date.now() / 1000 } = {}) {
  try {
    const [h, p, s] = auth.replace(/^Bearer /, '').split('.');
    const head = JSON.parse(b64(h)), c = JSON.parse(b64(p));
    if (head.alg !== 'RS256' || !repos.length || !site) return false;
    const jwk = (await getKeys()).find((k) => k.kid === head.kid); if (!jwk) return false;
    const alg = { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' };
    const key = await crypto.subtle.importKey('jwk', { kty: jwk.kty, n: jwk.n, e: jwk.e }, alg, false, ['verify']);
    return await crypto.subtle.verify(alg, key, b64(s), Buffer.from(`${h}.${p}`))
      && c.iss === ISS && c.aud === `site:${site}` && repos.includes(c.repository) && c.ref === 'refs/heads/main' && c.exp > now && (c.nbf ?? 0) <= now + 60;
  } catch { return false; }
}
