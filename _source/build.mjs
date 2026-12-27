import { build } from 'vite';
import { cp, readdir } from 'node:fs/promises';

const voices = (await readdir('media/audio')).filter(name=>/^(zara|timur)_[a-z_]+_\d+\.mp3$/.test(name));

// Pages serves the root of main. Only copy generated files, never clear media/.
await build({
  root: '_source', base: './', publicDir: false,
  define: {__VOICE_FILES__: JSON.stringify(voices)},
  build: {outDir: '../.build', emptyOutDir: true},
});
await cp('.build/assets', 'assets', {recursive:true});
await cp('.build/index.html', 'index.html');
