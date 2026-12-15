import react from '@vitejs/plugin-react';
import { defineConfig, loadEnv } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';
import { publicEnvKeys, readEnvironment } from './src/config/environment.js';

export default defineConfig(({ mode }) => {
  readEnvironment(loadEnv(mode, import.meta.dirname, 'VITE_'));
  return {
    envPrefix: [...publicEnvKeys],
    plugins: [
      react(),
      VitePWA({
        strategies: 'generateSW',
        registerType: 'prompt',
        injectRegister: false,
        includeManifestIcons: false,
        scope: '/',
        devOptions: { enabled: false },
        manifest: {
          id: '/',
          name: 'U-Scan',
          short_name: 'U-Scan',
          description: 'Aplicación de orientación y accesibilidad educativa. Versión provisional.',
          lang: 'es',
          start_url: '/',
          scope: '/',
          display: 'standalone',
          background_color: '#ffffff',
          theme_color: '#174ea6',
          icons: [
            { src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
            { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
            {
              src: '/icons/maskable-192.png',
              sizes: '192x192',
              type: 'image/png',
              purpose: 'maskable',
            },
            {
              src: '/icons/maskable-512.png',
              sizes: '512x512',
              type: 'image/png',
              purpose: 'maskable',
            },
          ],
        },
        workbox: {
          cacheId: 'u-scan',
          cleanupOutdatedCaches: true,
          skipWaiting: false,
          clientsClaim: true,
          // Solo archivos públicos producidos por esta compilación. Nunca respuestas de API.
          globPatterns: ['index.html', 'assets/**/*.{js,css,woff,woff2}', 'icons/*.{png,svg}'],
          ignoreURLParametersMatching: [],
          navigateFallback: '/index.html',
          navigateFallbackAllowlist: [/^\/(?:verification|offline)?\/?(?:\?.*)?$/],
          runtimeCaching: [],
        },
      }),
    ],
    server: {
      // Al cerrar Playwright, una petición keepalive puede sobrevivir al simulador.
      // Nunca reenviar tráfico sintético al backend de desarrollo.
      proxy: mode === 'e2e' ? {} : { '^/api/v1(?:/|$)': 'http://127.0.0.1:3000' },
      host: '127.0.0.1',
      port: 5173,
      strictPort: true,
    },
    preview: {
      host: '127.0.0.1',
      port: 4173,
      strictPort: true,
    },
    build: {
      target: 'es2022',
      rolldownOptions: {
        output: {
          codeSplitting: {
            groups: [
              { name: 'supabase', test: /[\\/]node_modules[\\/]@supabase[\\/]/ },
              { name: 'react', test: /[\\/]node_modules[\\/](react|react-dom|scheduler)[\\/]/ },
            ],
          },
        },
        treeshake: {
          // Ionic React registra cada control al usar su envoltorio. Conserva el inicio y los estilos globales.
          moduleSideEffects: [
            { test: /[\\/]@ionic[\\/]core[\\/]components[\\/]ion-[\w-]+\.js$/, sideEffects: false },
          ],
        },
      },
    },
  };
});
