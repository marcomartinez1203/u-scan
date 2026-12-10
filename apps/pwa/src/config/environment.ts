export interface PublicEnvironment {
  readonly supabase?: { readonly url: string; readonly key: string };
  readonly apiBaseUrl: string;
  readonly httpTimeoutMs: number;
}

interface EnvironmentInput {
  readonly VITE_SUPABASE_URL?: string;
  readonly VITE_SUPABASE_PUBLISHABLE_KEY?: string;
  readonly VITE_API_BASE_URL?: string;
  readonly VITE_HTTP_TIMEOUT_MS?: string;
}

export function readEnvironment(input: EnvironmentInput): PublicEnvironment {
  const allowed = [
    'VITE_API_BASE_URL',
    'VITE_HTTP_TIMEOUT_MS',
    'VITE_SUPABASE_URL',
    'VITE_SUPABASE_PUBLISHABLE_KEY',
  ];
  if (Object.keys(input).some((name) => name.startsWith('VITE_') && !allowed.includes(name))) {
    throw new Error('Variable VITE_* no autorizada en el entorno público.');
  }
  const projectUrl = input.VITE_SUPABASE_URL?.trim().replace(/\/$/, '');
  const key = input.VITE_SUPABASE_PUBLISHABLE_KEY?.trim();
  if (projectUrl || key) {
    if (
      !projectUrl ||
      !URL.canParse(projectUrl) ||
      !projectUrl.startsWith('https://') ||
      new URL(projectUrl).origin !== projectUrl ||
      !/^sb_publishable_[A-Za-z0-9_-]+$/.test(key ?? '')
    ) {
      throw new Error('Revisa la URL HTTPS y la clave publicable de Supabase en la PWA.');
    }
  }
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

  return Object.freeze({
    apiBaseUrl: apiBaseUrl.replace(/\/+$/, '') || '/',
    httpTimeoutMs,
    ...(projectUrl && key ? { supabase: { url: projectUrl, key } } : {}),
  });
}
