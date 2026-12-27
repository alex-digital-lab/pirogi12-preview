import { build } from 'vite';
import { cp } from 'node:fs/promises';

// Pages serves the root of main. Only copy generated files, never clear media/.
await build({
  root: '_source', base: './', publicDir: false,
  build: {outDir: '../.build', emptyOutDir: true},
});
await cp('.build/assets', 'assets', {recursive:true});
await cp('.build/index.html', 'index.html');
