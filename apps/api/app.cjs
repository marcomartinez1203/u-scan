// Vercel carga un único módulo de Node, sin resolver paquetes del monorepositorio al arrancar.
try {
  module.exports = require('./dist/handler.cjs').default;
} catch (error) {
  const configuration =
    error.message?.startsWith('Configuración inválida en ') ||
    error.message?.startsWith('Revisa SUPABASE_URL');
  const code = configuration ? 'CONFIG_UNAVAILABLE' : 'APP_UNAVAILABLE';
  console.error(JSON.stringify({ event: 'startup_failed', code, cause: error.code ?? error.name }));
  const express = require('express');
  const unavailable = express();
  unavailable.disable('x-powered-by');
  unavailable.use((_req, res) => {
    res
      .set('Cache-Control', 'no-store')
      .status(503)
      .json({
        error: { code, message: 'La API no está disponible en este momento.' },
      });
  });
  module.exports = unavailable;
}
