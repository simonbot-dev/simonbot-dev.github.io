// The frameworks and tools that other packages ask to be installed beside them. "names" are the npm packages that stand for a partner.
// tick: from which major we show a row in charts and lists. Newer majors appear by themselves as soon as they are released.
export const PARTNERS = [
  { id: 'react', label: 'React', names: ['react', 'react-dom'], from: 16 },
  { id: 'next', label: 'Next', names: ['next'], from: 13 },
  { id: 'vue', label: 'Vue', names: ['vue'], from: 2 },
  { id: 'angular', label: 'Angular', names: ['@angular/core', '@angular/common'], from: 17 },
  { id: 'svelte', label: 'Svelte', names: ['svelte'], from: 3 },
  { id: 'eslint', label: 'ESLint', names: ['eslint'], from: 7 },
  { id: 'vite', label: 'Vite', names: ['vite'], from: 4 },
  { id: 'vitest', label: 'Vitest', names: ['vitest'], from: 1 },
  { id: 'typescript', label: 'TypeScript', names: ['typescript'], from: 4 },
  { id: 'tailwindcss', label: 'Tailwind CSS', names: ['tailwindcss'], from: 2 },
  { id: 'webpack', label: 'webpack', names: ['webpack'], from: 4 },
  { id: 'babel', label: 'Babel', names: ['@babel/core'], from: 6 },
  { id: 'rollup', label: 'Rollup', names: ['rollup'], from: 2 },
];
/** Node.js is asked for in "engines", not as a peer. Its releases are read from the npm package "node", which carries every version. */
export const NODE = { id: 'node', label: 'Node.js', names: ['node'], from: 18 };
/** Even versions up to 26 get long-term support; from 27 on every version does (Node.js project, 2026). */
export const lts = (m) => m >= 27 || m % 2 === 0;
