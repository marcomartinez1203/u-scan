export interface PublicEnvironment {
  readonly apiBaseUrl: string;
  readonly httpTimeoutMs: number;
}

interface EnvironmentInput {
  readonly VITE_API_BASE_URL?: string;
  readonly VITE_HTTP_TIMEOUT_MS?: string;
}

export function readEnvironment(input: EnvironmentInput): PublicEnvironment {
  const apiBaseUrl = input.VITE_API_BASE_URL?.trim() || '/api';
  const relative = apiBaseUrl.startsWith('/') && !apiBaseUrl.startsWith('//');
  let url: URL;
  try {
    url = new URL(apiBaseUrl, relative ? 'https://u-scan.invalid' : undefined);
  } catch {
    throw new Error('VITE_API_BASE_URL debe ser una ruta absoluta o una URL HTTP(S) válida.');
  }
  if (
    !['http:', 'https:'].includes(url.protocol) ||
    url.username ||
    url.password ||
    url.search ||
    url.hash ||
    apiBaseUrl.includes('\\') ||
    /\s/.test(apiBaseUrl) ||
    apiBaseUrl.startsWith('//')
  ) {
    throw new Error(
      'VITE_API_BASE_URL no admite credenciales, parámetros, fragmentos ni barras inversas.',
    );
  }

  const httpTimeoutMs = Number(input.VITE_HTTP_TIMEOUT_MS?.trim() || '10000');
  if (!Number.isInteger(httpTimeoutMs) || httpTimeoutMs < 1 || httpTimeoutMs > 120000) {
    throw new Error('VITE_HTTP_TIMEOUT_MS debe ser un entero entre 1 y 120000.');
  }

  return Object.freeze({ apiBaseUrl: apiBaseUrl.replace(/\/+$/, '') || '/', httpTimeoutMs });
}
