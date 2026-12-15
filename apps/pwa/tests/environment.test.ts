import { describe, expect, it } from 'vitest';
import { readEnvironment } from '../src/config/environment';

describe('entorno público', () => {
  it('ignora los metadatos de Vercel y conserva la configuración de la aplicación', () => {
    const input = {
      VITE_API_BASE_URL: '/api',
      VITE_VERCEL_ENV: 'production',
      VITE_VERCEL_URL: 'preview.example.invalid',
      VITE_VERCEL_GIT_COMMIT_MESSAGE: 'test-marker',
    };
    expect(readEnvironment(input)).toEqual({ apiBaseUrl: '/api', httpTimeoutMs: 10000 });
  });

  it('rechaza sufijos de claves públicas incluso en Vercel, sin imprimir el valor', () => {
    const input = {
      VITE_API_BASE_URL: '/api',
      VITE_VERCEL_ENV: 'production',
      VITE_API_BASE_URL_PRIVATE: 'private-test-marker',
    };
    expect(() => readEnvironment(input)).toThrow(
      /^Variable VITE_API_BASE_URL_PRIVATE no autorizada en el entorno público\.$/,
    );
  });

  it('rechaza material privado o una configuración parcial antes de compilar', () => {
    const url = 'https://project.invalid';
    expect(() => readEnvironment({ VITE_SUPABASE_URL: url })).toThrow();
    expect(() =>
      readEnvironment({
        VITE_SUPABASE_URL: url,
        VITE_SUPABASE_PUBLISHABLE_KEY: 'sb_secret_test_marker',
      }),
    ).toThrow();
    const misplaced = { VITE_API_BASE_URL: '/api', VITE_DATABASE_URL: 'private-test-marker' };
    expect(() => readEnvironment(misplaced)).toThrow();
  });
  it('permite iniciar sin archivos privados de entorno', () => {
    expect(readEnvironment({})).toEqual({ apiBaseUrl: '/api', httpTimeoutMs: 10000 });
  });

  it('normaliza una URL HTTP y convierte el tiempo de espera', () => {
    expect(
      readEnvironment({
        VITE_API_BASE_URL: ' https://example.test/api/ ',
        VITE_HTTP_TIMEOUT_MS: '2500',
      }),
    ).toEqual({ apiBaseUrl: 'https://example.test/api', httpTimeoutMs: 2500 });
  });

  it.each([
    'javascript:alert(1)',
    '//example.test/api',
    '/\\example.test',
    'https://user:password@example.test/api',
    '/api?token=private',
    '/api#fragment',
    'not-a-url',
    '/a pi',
  ])('rechaza una URL base inválida: %s', (value) => {
    expect(() => readEnvironment({ VITE_API_BASE_URL: value })).toThrow();
  });

  it.each(['0', '-1', 'Infinity', 'NaN', '1.5', '120001'])('rechaza el timeout %s', (value) => {
    expect(() => readEnvironment({ VITE_HTTP_TIMEOUT_MS: value })).toThrow();
  });
});
