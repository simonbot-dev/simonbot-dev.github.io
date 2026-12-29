// Lets plain Node import .sql files as text, like the bundle does. Used by the tests: node --import ./kit/sql-loader.mjs
import { registerHooks } from 'node:module';
import { readFileSync } from 'node:fs';
registerHooks({ load: (url, ctx, next) => (url.endsWith('.sql') ? { format: 'module', shortCircuit: true, source: `export default ${JSON.stringify(readFileSync(new URL(url), 'utf8'))}` } : next(url, ctx)) });
