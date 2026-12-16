import express from 'express';
import console from 'node:console';

// El artefacto incluye los módulos internos y @u-scan/shared sin enlaces al workspace.
async function loadApp() {
  try {
    const { default: app } = await import('./dist/handler.js');
    return app;
  } catch (error) {
    const configuration =
      error.message?.startsWith('Configuración inválida en ') ||
      error.message?.startsWith('Revisa SUPABASE_URL');
    const code = configuration ? 'CONFIG_UNAVAILABLE' : 'APP_UNAVAILABLE';
    console.error(
      JSON.stringify({ event: 'startup_failed', code, cause: error.code ?? error.name }),
    );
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
    return unavailable;
  }
}

export default await loadApp();
