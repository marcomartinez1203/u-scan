// Una sola entrega pendiente por pestaña. Nunca guardar el token, la ruta,
// el estímulo, las respuestas ni los datos del titular.
const storageKey = 'uscan:pending-interruption';

export function readInterruption() {
  try {
    return sessionStorage.getItem(storageKey);
  } catch {
    return null;
  }
}

export function rememberInterruption(marker: string) {
  try {
    sessionStorage.setItem(storageKey, marker);
  } catch {
    // La petición keepalive también funciona si se restringe el almacenamiento.
  }
}

export function clearInterruption(marker?: string) {
  try {
    // Una confirmación tardía no debe borrar un envío posterior.
    if (!marker || marker === readInterruption()) sessionStorage.removeItem(storageKey);
  } catch {
    // El navegador puede haber revocado el acceso a sessionStorage.
  }
}
