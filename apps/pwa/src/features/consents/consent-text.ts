import type { ConsentPurpose, ConsentReceipt } from '@u-scan/shared';

export const titles: Record<ConsentPurpose, string> = {
  screening: 'Tamizaje',
  support: 'Acompañamiento institucional',
};
export const proposals: Record<ConsentPurpose, string> = {
  screening:
    'Te proponemos participar voluntariamente en cuatro estaciones para explorar posibles barreras de accesibilidad y necesidades de apoyo educativo. U-Scan registraría tus respuestas, los tiempos de interacción y los indicadores del recorrido. Los resultados individuales serían confidenciales y estarían sujetos a controles de acceso. U-Scan no realiza diagnósticos médicos ni psicológicos. Puedes rechazar la participación y seguir solicitando acompañamiento.',
  support:
    'Puedes solicitar apoyo de Bienestar Universitario aunque no hayas iniciado o completado el tamizaje. Esta autorización permitiría compartir con personal autorizado los datos de contacto y la información pertinente para atender tu solicitud. Podrías retirar esta autorización desde tu perfil.',
};
export function statusText(row: ConsentReceipt | null) {
  if (!row) return 'Sin decisión para esta versión';
  if (row.withdrawnAt) return 'Autorización retirada';
  return row.decision === 'accepted' ? 'Autorización aceptada' : 'Autorización rechazada';
}
export const displayTime = (value: string) =>
  new Intl.DateTimeFormat('es-CO', { dateStyle: 'medium', timeStyle: 'short' }).format(
    new Date(value),
  );
