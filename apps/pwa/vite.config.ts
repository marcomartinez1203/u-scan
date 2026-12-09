import react from '@vitejs/plugin-react';
import { defineConfig, loadEnv } from 'vite';
import { readEnvironment } from './src/config/environment.js';

export default defineConfig(({ mode }) => {
  readEnvironment(loadEnv(mode, import.meta.dirname, 'VITE_'));
  return {
    plugins: [react()],
    server: {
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
    },
  };
});
