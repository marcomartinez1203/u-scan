import { describe, expect, it } from 'vitest';
import { readEnvironment } from '../src/config/environment';

describe('entorno público', () => {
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
