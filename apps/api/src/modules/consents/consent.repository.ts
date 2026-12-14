import type {
  ConsentDecision,
  ConsentDocument,
  ConsentPurpose,
  ConsentReceipt,
} from '@u-scan/shared';
import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '../../types/database.generated.js';
import { ApiError } from '../../errors/api-error.js';
import { purposeSchema } from './consent.schema.js';

export type ConsentClient = SupabaseClient<Database>;
type Functions = Database['public']['Functions'];
type Version = Functions['uscan_versions']['Returns'][number];
type Decision = Functions['uscan_consents']['Returns'][number];

function check(error: { code: string } | null, status: number) {
  if (!error) return;
  if (status === 401) throw new ApiError(401, 'ACCESS_DENIED', 'La sesión ha caducado.');
  if (error.code === '42501')
    throw new ApiError(403, 'CONSENT_DENIED', 'Esta operación no está disponible para la cuenta.');
  if (['23514', '23503', 'P0002'].includes(error.code))
    throw new ApiError(
      409,
      'CONSENT_CHANGED',
      'Consulta la versión y el estado actuales antes de continuar.',
    );
  throw new ApiError(
    503,
    'CONSENT_UNAVAILABLE',
    'No se pudo consultar o confirmar la autorización.',
  );
}
function document(row: Version): ConsentDocument {
  return {
    id: row.id,
    purpose: purposeSchema.parse(row.purpose),
    version: row.version,
    effectiveAt: row.effective_at,
    body: row.body,
  };
}
export function receipt(row: Decision, doc: ConsentDocument): ConsentReceipt {
  if (row.decision !== 'accepted' && row.decision !== 'declined')
    throw new Error('Decisión desconocida');
  return {
    id: row.id,
    decision: row.decision,
    decidedAt: row.decided_at,
    withdrawnAt: row.withdrawn_at,
    document: doc,
  };
}
export async function currentDocument(client: ConsentClient, purpose: ConsentPurpose) {
  const { data, error, status } = await client
    .rpc('uscan_versions')
    .eq('purpose', purpose)
    .order('effective_at', { ascending: false })
    .limit(1)
    .maybeSingle();
  check(error, status);
  return data ? document(data) : null;
}
export async function latestReceipt(client: ConsentClient, doc: ConsentDocument) {
  const { data, error, status } = await client
    .rpc('uscan_consents')
    .eq('version_id', doc.id)
    .order('decided_at', { ascending: false })
    .order('id', { ascending: false })
    .limit(1)
    .maybeSingle();
  check(error, status);
  return data ? receipt(data, doc) : null;
}
export async function history(client: ConsentClient, offset: number) {
  const size = 20;
  const { data, error, status } = await client
    .rpc('uscan_consents')
    .order('decided_at', { ascending: false })
    .order('id', { ascending: false })
    .range(offset, offset + size);
  check(error, status);
  const rows = (data ?? []).slice(0, size);
  if (!rows.length) return { entries: [], next: null };
  const versions = await client
    .rpc('uscan_versions')
    .in('id', [...new Set(rows.map((row) => row.version_id))]);
  check(versions.error, versions.status);
  const documents = new Map(versions.data?.map((row) => [row.id, document(row)]));
  return {
    entries: rows.map((row) => {
      const doc = documents.get(row.version_id);
      if (!doc) throw new Error('Versión no disponible');
      return receipt(row, doc);
    }),
    next: data && data.length > size ? offset + size : null,
  };
}
export async function decide(client: ConsentClient, versionId: string, decision: ConsentDecision) {
  const { data, error, status } = await client.rpc('uscan_decide', {
    p_version: versionId,
    p_decision: decision,
  });
  check(error, status);
  return data;
}
export async function withdraw(client: ConsentClient, id: string) {
  const { error, status } = await client.rpc('uscan_withdraw', { p_consent: id });
  check(error, status);
}
