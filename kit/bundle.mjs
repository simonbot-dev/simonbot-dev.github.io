// Usage: node kit/bundle.mjs <slug> app | boot | mcp. Writes one file for a Neon function to dist/<slug>/.
import { build } from 'esbuild';
const [slug, what] = process.argv.slice(2), from = { app: `projects/${slug}/app.mjs`, boot: 'kit/boot.mjs', mcp: `projects/${slug}/mcp.mjs` }[what];
const outfile = `dist/${slug}/${{ app: 'app.mjs', boot: 'boot/index.mjs', mcp: 'mcp/index.mjs' }[what]}`;
await build({ entryPoints: [from], bundle: true, platform: 'node', target: 'node24', format: 'esm', minify: true, loader: { '.sql': 'text' }, outfile, logLevel: 'warning', banner: what === 'app' ? { js: "import{createRequire as __r}from'node:module';const require=__r('file:///');" } : {} });
console.log(outfile);
