import { build } from 'esbuild';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { strict as assert } from 'node:assert';

const options = {
  absWorkingDir: fileURLToPath(new URL('../', import.meta.url)),
  bundle: true,
  platform: 'node',
  format: 'cjs',
  target: 'node22',
};

// El servicio no debe publicar los archivos ESM de la compilación local de TypeScript.
await build({ ...options, entryPoints: ['src/app.ts'], outfile: 'dist/handler.cjs' });
await build({
  ...options,
  entryPoints: ['app.cjs'],
  outfile: 'dist/vercel/app.cjs',
  external: ['express'],
});

const require = createRequire(import.meta.url);
const app = require('../dist/vercel/app.cjs');
assert.equal(typeof app, 'function', 'Vercel necesita un manejador HTTP CommonJS.');
assert.equal(app.get('etag'), false, 'No se pudo inicializar la API de U-Scan.');
