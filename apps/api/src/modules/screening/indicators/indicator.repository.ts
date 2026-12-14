import type postgres from 'postgres';
import type { Calculation } from './engine.js';
import { snapshotSchema } from './definitions.js';

export type Reason = 'validation' | 'reprocessing';
export function indicatorRepository(db: postgres.Sql) {
  return async function transaction<T>(userId: string, work: (store: Store) => Promise<T>) {
    return db.begin('isolation level read committed', async (tx) => {
      const [role] = await tx`select rolname from pg_roles where rolname=session_user
        and not (rolsuper or rolbypassrls or rolcreaterole or rolcreatedb or rolinherit)
        and not pg_has_role(session_user,'uscan_workflow','MEMBER')
        and not pg_has_role(session_user,'uscan_results','MEMBER')
        and not pg_has_role(session_user,'authenticated','MEMBER')
        and pg_has_role(session_user,'uscan_indicator_backend','MEMBER')`;
      if (!role) throw new Error('Se requiere una conexión dedicada de validación.');
      await tx`set local role uscan_indicator_backend`;
      await tx`select set_config('request.jwt.claim.sub','',true),
        set_config('request.jwt.claims',${JSON.stringify({ role: 'authenticated', sub: userId })},true)`;
      return work({
        async read(run, indicator) {
          const [record] = await tx`select uscan.indicator_source_v1(${run},${indicator}) snapshot`;
          const data = snapshotSchema.parse(record?.snapshot);
          if (data.source.run !== run || data.source.indicator !== indicator)
            throw new Error('Fuente incompatible.');
          return data;
        },
        async save(result, reason) {
          const [row] = await tx`select uscan.persist_indicator_v1(
            ${result.run},${result.indicator},${result.engineVersion},${result.sha256},
            ${result.sufficiency},${tx.json(result.items)},${reason}) id`;
          if (!row?.id) throw new Error('Escritura sin confirmar.');
          return String(row.id);
        },
      });
    });
  };
}
type Store = {
  read(run: string, indicator: string): Promise<unknown>;
  save(result: Calculation, reason: Reason): Promise<string>;
};
