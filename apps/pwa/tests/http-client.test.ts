import { afterEach, describe, expect, it, vi } from 'vitest';
import { createHttpClient } from '../src/services/http-client';

const client = createHttpClient({ apiBaseUrl: 'https://example.test/api', httpTimeoutMs: 100 });

afterEach(() => vi.useRealTimers());

describe('cliente HTTP', () => {
  it('envía JSON sin credenciales ni caché y devuelve datos sin asumir un esquema', async () => {
    const fetchMock = vi.fn().mockResolvedValue(Response.json({ accepted: true }));
    vi.stubGlobal('fetch', fetchMock);
    await expect(
      client.request('checks', { method: 'POST', body: { test: true } }),
    ).resolves.toEqual({
      accepted: true,
    });
    const [url, options] = fetchMock.mock.calls[0] as [URL, RequestInit];
    expect(url.href).toBe('https://example.test/api/checks');
    expect(options).toMatchObject({
      method: 'POST',
      body: '{"test":true}',
      credentials: 'omit',
      cache: 'no-store',
      redirect: 'error',
    });
    expect(new Headers(options.headers).get('content-type')).toBe('application/json');
  });

  it.each([204, 200])('acepta una respuesta vacía con estado %s', async (status) => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(null, { status })));
    await expect(client.request('checks')).resolves.toBeUndefined();
  });

  it('distingue errores HTTP sin exponer mensajes del servidor', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(new Response('private details', { status: 503 })),
    );
    await expect(client.request('checks')).rejects.toMatchObject({
      kind: 'http',
      status: 503,
      message: 'No se pudo completar la solicitud.',
    });
  });

  it.each([
    ['text/html', '<html>error</html>'],
    ['application/json', '{invalid'],
  ])('detecta una respuesta inválida %s', async (contentType, body) => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(new Response(body, { headers: { 'content-type': contentType } })),
    );
    await expect(client.request('checks')).rejects.toMatchObject({ kind: 'invalid-response' });
  });

  it('distingue fallos de red', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('Failed to fetch')));
    await expect(client.request('checks')).rejects.toMatchObject({ kind: 'network' });
  });

  it('cancela al superar el tiempo de espera', async () => {
    vi.useFakeTimers();
    vi.stubGlobal(
      'fetch',
      vi.fn(
        (_url: URL, options: RequestInit) =>
          new Promise((_resolve, reject) => {
            options.signal?.addEventListener('abort', () => reject(options.signal?.reason));
          }),
      ),
    );
    const result = expect(client.request('checks')).rejects.toMatchObject({ kind: 'timeout' });
    await vi.advanceTimersByTimeAsync(100);
    await result;
    expect(vi.getTimerCount()).toBe(0);
  });

  it('propaga una cancelación solicitada por quien llama', async () => {
    const controller = new AbortController();
    vi.stubGlobal(
      'fetch',
      vi.fn(
        (_url: URL, options: RequestInit) =>
          new Promise((_resolve, reject) => {
            options.signal?.addEventListener('abort', () => reject(options.signal?.reason));
          }),
      ),
    );
    const request = client.request('checks', { signal: controller.signal });
    controller.abort();
    await expect(request).rejects.toMatchObject({ name: 'AbortError' });
  });

  it.each([
    '../outside',
    '%2e%2e/outside',
    '//other.test/check',
    'https://other.test/check',
    '/outside',
  ])('impide escapar de la base: %s', async (path) => {
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);
    await expect(client.request(path)).rejects.toThrow(TypeError);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('rechaza cuerpos GET antes de llamar a la red', async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);
    await expect(client.request('checks', { body: {} })).rejects.toThrow(TypeError);
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
