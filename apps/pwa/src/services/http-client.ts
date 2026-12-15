import type { PublicEnvironment } from '../config/environment';

type HttpErrorKind = 'http' | 'network' | 'timeout' | 'invalid-response';

export class HttpError extends Error {
  constructor(
    message: string,
    public readonly kind: HttpErrorKind,
    public readonly status?: number,
  ) {
    super(message);
    this.name = 'HttpError';
  }
}

interface RequestOptions {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  body?: unknown;
  headers?: HeadersInit;
  signal?: AbortSignal;
  keepalive?: boolean;
}

// No realiza solicitudes hasta invocar request. Los datos recibidos requieren validación.
export function createHttpClient({ apiBaseUrl, httpTimeoutMs }: PublicEnvironment) {
  return {
    async request(path: string, options: RequestOptions = {}): Promise<unknown> {
      const base = new URL(`${apiBaseUrl.replace(/\/+$/, '')}/`, globalThis.location?.origin);
      const url = new URL(path, base);
      if (
        /^[a-z][a-z\d+.-]*:/i.test(path) ||
        /^[\\/]/.test(path) ||
        url.origin !== base.origin ||
        !url.pathname.startsWith(base.pathname) ||
        url.hash
      ) {
        throw new TypeError('La ruta HTTP debe ser relativa y permanecer dentro de la URL base.');
      }

      const method = options.method ?? 'GET';
      if (method === 'GET' && options.body !== undefined) {
        throw new TypeError('Las solicitudes GET no admiten cuerpo.');
      }
      const headers = new Headers(options.headers);
      if (!headers.has('Accept')) headers.set('Accept', 'application/json');
      const body = options.body === undefined ? undefined : JSON.stringify(options.body);
      if (body !== undefined) headers.set('Content-Type', 'application/json');

      const controller = new AbortController();
      const cancel = () => controller.abort(options.signal?.reason);
      if (options.signal?.aborted) cancel();
      else options.signal?.addEventListener('abort', cancel, { once: true });

      let timedOut = false;
      const timer = setTimeout(() => {
        timedOut = true;
        controller.abort();
      }, httpTimeoutMs);

      try {
        const response = await fetch(url, {
          method,
          headers,
          ...(body !== undefined ? { body } : {}),
          signal: controller.signal,
          keepalive: options.keepalive ?? false,
          credentials: 'omit',
          cache: 'no-store',
          redirect: 'error',
        });
        if (!response.ok) {
          throw new HttpError('No se pudo completar la solicitud.', 'http', response.status);
        }
        if (response.status === 204) return undefined;
        const text = await response.text();
        if (!text) return undefined;
        const mediaType = response.headers.get('content-type')?.split(';')[0]?.trim().toLowerCase();
        if (mediaType !== 'application/json' && !mediaType?.endsWith('+json')) {
          throw new HttpError('La respuesta del servidor no es JSON.', 'invalid-response');
        }
        try {
          return JSON.parse(text) as unknown;
        } catch {
          throw new HttpError(
            'La respuesta del servidor contiene JSON inválido.',
            'invalid-response',
          );
        }
      } catch (error) {
        if (options.signal?.aborted) throw options.signal.reason;
        if (timedOut) throw new HttpError('La solicitud superó el tiempo de espera.', 'timeout');
        if (error instanceof HttpError) throw error;
        throw new HttpError('No se pudo establecer comunicación con el servidor.', 'network');
      } finally {
        clearTimeout(timer);
        options.signal?.removeEventListener('abort', cancel);
      }
    },
  };
}
