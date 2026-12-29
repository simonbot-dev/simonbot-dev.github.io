// Wikidata query service, politely: one question at a time, POST, retries with patience.
const UA = 'static-site-build/1.0 (runs once a month; node fetch)';
export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
export async function sparql(query, { tries = 5 } = {}) {
  for (let i = 1; ; i++) {
    let why;
    try {
      const r = await fetch('https://query.wikidata.org/sparql', { method: 'POST', headers: { 'user-agent': UA, accept: 'application/sparql-results+json', 'content-type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ query }), signal: AbortSignal.timeout(90000) });
      if (r.ok) return (await r.json()).results.bindings.map((b) => Object.fromEntries(Object.entries(b).map(([k, v]) => [k, v.value.replace('http://www.wikidata.org/entity/', '')])));
      why = `${r.status} ${(await r.text()).slice(0, 3000).replace(/^SPARQL-QUERY[\s\S]*?java/, "java")}`;
    } catch (e) { why = e.message; }
    if (i >= tries || why.startsWith("400")) throw new Error(`Wikidata: ${why}`);
    console.log(`try ${i}: ${why.slice(0, 120)}`); await sleep(i * 8000);
  }
}
export const chunks = (a, n) => Array.from({ length: Math.ceil(a.length / n) }, (_, i) => a.slice(i * n, i * n + n));
export { UA };
