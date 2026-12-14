import { readFile, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import assert from 'node:assert/strict';
import { withDatabase } from './schema-db.mjs';

// Paso de aprovisionamiento, separado de la conexión privada del procesador.
const bank = JSON.parse(await readFile('src/modules/screening/indicators/keys.v1.json', 'utf8'));
const digest = createHash('sha256').update(JSON.stringify(bank)).digest('hex');
await withDatabase(async (db) => {
  const rows = await db.begin(
    'read only',
    (tx) => tx`select i.id,i.code,i.definition_ref,s.code station
    from uscan.indicators i join uscan.stations s on s.id=i.station_id
    where i.version=1 and i.definition_ref like 'descriptive/0.1/%' order by i.code`,
  );
  assert.equal(rows.length, 16);
  const ids = {};
  for (const { code, specRef } of bank.definitions) {
    const entry = rows.find((row) => row.code === code);
    assert.equal(entry?.station, specRef.split('/')[0]);
    assert.equal(entry.definition_ref, 'descriptive/0.1/' + specRef + '/' + digest);
    ids[code] = entry.id;
  }
  await writeFile('.env.indicators.json', JSON.stringify(ids, null, 2) + '\n', { mode: 0o600 });
});
