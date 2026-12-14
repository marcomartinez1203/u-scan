import test from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { calculateActivity, consolidate } from '../dist/modules/screening/indicators/engine.js';
import {
  definitions,
  validationRequest,
} from '../dist/modules/screening/indicators/definitions.js';

function fixture(code = 'V01') {
  const def = definitions.find((d) => d.code === code);
  const source = {
    code,
    definition: def.definition,
    spec: def.spec,
    run: randomUUID(),
    indicator: randomUUID(),
    activity: randomUUID(),
    execution: randomUUID(),
    state: 'completed',
    responses: [],
    events: [],
  };
  const event = (kind, item = null, detail = null) =>
    source.events.push({ id: randomUUID(), kind, item, detail, n: source.events.length + 1 });
  const answer = (item, value = 'option_1', ms = 0) =>
    source.responses.push({
      id: randomUUID(),
      sequence: source.responses.length + 1,
      item,
      answer: value,
      ms,
      cut: source.events.length,
    });
  const snapshot = { source, sha256: '0'.repeat(64) };
  const calculate = () => calculateActivity(snapshot);
  event('start');
  event('viewport', null, 'compact');
  return { source, snapshot, answer, event, calculate };
}

test('Vista completa, cero ms observado, orden independiente de entrega y revisión cerrada', () => {
  const f = fixture();
  f.answer(1);
  f.answer(2);
  f.answer(3);
  f.event('complete');
  const original = f.calculate();
  assert.equal(original.sufficiency, 'available');
  assert.ok(original.items.every((i) => i.activeMs === 0 && i.comparison === 'unavailable'));
  f.source.events.reverse();
  f.source.responses.reverse();
  assert.deepEqual(f.calculate(), original);
  f.source.definition += 'v2';
  assert.throws(f.calculate);
  assert.equal(
    validationRequest.safeParse({
      sessionId: randomUUID(),
      station: 'visual',
      reason: 'validation',
      methodology: '0.2',
    }).success,
    false,
  );
});

test('Una ayuda, la adaptación y la omisión afectan solo al estímulo y corte correspondientes', () => {
  const f = fixture();
  f.event('help', 1);
  f.answer(1, 'option_4', null);
  f.event('adaptation_on', 1, 'linear');
  f.event('skip_item', 2);
  f.event('skip');
  f.source.state = 'skipped';
  const result = f.calculate();
  assert.equal(result.sufficiency, 'partial');
  assert.deepEqual(
    result.items.map((i) => i.coverage),
    ['answered', 'skipped_item', 'skipped_activity'],
  );
  assert.equal(result.items[0].reason, 'missing_time');
  assert.equal(result.items[0].helpCount, 1);
  assert.deepEqual(result.items[0].adaptations, []);
  assert.equal(result.items[0].activeMs, undefined);
});

test('Omisión total, interrupción sin respuesta y falta de datos conservan causas distintas', () => {
  const f = fixture();
  f.event('interrupt', 1);
  f.source.state = 'interrupted';
  assert.deepEqual(
    f.calculate().items.map((i) => i.coverage),
    ['interrupted', 'missing', 'missing'],
  );
  const other = fixture();
  other.source.state = 'skipped';
  other.event('skip');
  assert.equal(other.calculate().sufficiency, 'unobserved');
  assert.ok(other.calculate().items.every((i) => i.coverage === 'skipped_activity'));
});

test('Corte imposible, respuesta duplicada y contradicción con omisión se distinguen de una opción válida', () => {
  const f = fixture();
  f.answer(1);
  f.answer(1);
  f.answer(2);
  f.answer(3);
  f.source.responses[3].cut = 99;
  f.event('skip_item', 2);
  const result = f.calculate();
  assert.equal(result.sufficiency, 'inconsistent');
  assert.ok(result.items.every((i) => i.coverage === 'inconsistent'));
  f.source.events[1].n = 1;
  assert.throws(f.calculate);
});

test('La duración auditiva excluye la reproducción y las escuchas repetidas quedan separadas', () => {
  const f = fixture('A02');
  f.answer(1);
  f.event('listen', 2);
  f.event('replay', 2);
  f.event('replay', 2);
  f.answer(2, 'option_2', 350);
  const { items } = f.calculate();
  assert.equal(items[0].coverage, 'inconsistent');
  assert.equal(items[1].replays, 2);
  assert.equal(items[1].activeMs, 350);
});

test('Memoria exige una exposición del intento vigente y distingue reexposición de reconstrucción', () => {
  const f = fixture('C02');
  const layout = 'medium.grid.base.standard';
  f.event('present', 1, layout);
  f.event('exposure', 1, '500');
  f.event('interrupt', 1);
  f.event('resume');
  f.event('restart', 1, layout);
  f.answer(1, '1.2', 181);
  assert.equal(f.calculate().items[0].coverage, 'inconsistent');
  f.source.responses = [];
  f.event('exposure', 1, '240');
  f.event('edits', 1, '2');
  f.answer(1, '1.2', 181);
  const result = f.calculate();
  assert.equal(result.items[0].exposureMs, 240);
  assert.equal(result.items[0].activeMs, 181);
  assert.equal(result.items[0].restarts, 1);
  assert.equal(result.trace[0].attempts.length, 2);
});

test('Ambos órdenes de la reserva se conservan como respuestas sin emitir coincidencia', () => {
  const f = fixture('C04');
  f.event('present', 2, 'compact.linear.large.contrast');
  f.event('edits', 2, '4');
  f.answer(2, '3.1.4.2');
  const first = f.calculate();
  assert.equal(first.items[1].coverage, 'answered');
  f.source.responses[0].answer = '3.4.1.2';
  assert.deepEqual(f.calculate().items, first.items);
  f.source.responses[0].answer = '3.4.1.1';
  assert.equal(f.calculate().items[1].coverage, 'inconsistent');
});

test('El campus admite rutas alternativas, detecta transiciones imposibles y evita sumar tiempos superpuestos', () => {
  for (const route of [
    ['directory/directory', 'schedule/directory_schedule', 'choose/review_directory_schedule'],
    ['classes/classes', 'schedule/schedule', 'choose/review_schedule'],
  ]) {
    const f = fixture('T01');
    f.event('present', 1, 'wide.grid.base.standard');
    for (const move of route) {
      f.event('tech_step', 1, move);
      f.event('tech_time', 1, '10');
    }
    f.answer(1, 'schedule', 34);
    assert.equal(f.calculate().items[0].steps, 3);
    assert.equal(f.calculate().items[0].activeMs, 34);
    f.source.events[3].detail = 'choose/schedule';
    assert.equal(f.calculate().items[0].coverage, 'inconsistent');
  }
});

test('Un corte durante una pausa es inconsistente y una duración sin elección queda sin respuesta', () => {
  const f = fixture();
  f.event('pause', 1);
  f.answer(1);
  f.event('resume');
  f.answer(2, null, 320);
  const result = f.calculate();
  assert.equal(result.items[0].coverage, 'inconsistent');
  assert.equal(result.items[1].coverage, 'missing');
  assert.equal(result.items[1].activeMs, undefined);
});

test('Consolidación de 12 posiciones en orden canónico y rechazo de mezcla de recorridos', () => {
  const run = randomUUID();
  const rows = ['V04', 'V03', 'V02', 'V01'].map((code) => {
    const f = fixture(code);
    f.source.run = run;
    for (const n of [1, 2, 3]) f.answer(n);
    return f.calculate();
  });
  const station = consolidate('visual', rows);
  assert.equal(station.coverage.answered, 12);
  assert.deepEqual(
    station.activities.map((r) => r.code),
    ['V01', 'V02', 'V03', 'V04'],
  );
  rows[0].run = randomUUID();
  assert.throws(() => consolidate('visual', rows));
});
