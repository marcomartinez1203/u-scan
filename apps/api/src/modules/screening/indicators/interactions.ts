import { campusMap, cognitiveCodes, cognitiveSize, technologyCodes } from '@u-scan/shared';
import type { Definition, Event, Observation, Response, Source } from './definitions.js';

const invalid: Observation = {
  coverage: 'inconsistent',
  reason: 'conflict',
  comparison: 'unavailable',
};
const layout = /^(compact|medium|wide)\.(grid|linear)\.(base|large)\.(standard|contrast)$/;
const validMs = (ms: number) => Number.isInteger(ms) && ms >= 0 && ms <= 2147483647;
function eventNumber(event: Event) {
  if (event.detail === null || !/^\d{1,10}$/.test(event.detail)) return undefined;
  const n = Number(event.detail);
  return validMs(n) ? n : undefined;
}

export function orderedSource(source: Source) {
  const events = [...source.events].sort((a, b) => a.n - b.n);
  const responses = [...source.responses].sort((a, b) => a.sequence - b.sequence);
  if (
    new Set(events.map((e) => e.id)).size !== events.length ||
    events.some((e, i) => e.n !== i + 1) ||
    new Set(responses.map((r) => r.id)).size !== responses.length ||
    new Set(responses.map((r) => r.sequence)).size !== responses.length ||
    responses.some(
      (r, i) => i > 0 && (r.cut < responses[i - 1]!.cut || r.item < responses[i - 1]!.item),
    ) ||
    (!source.execution && (source.state || responses.length || events.length))
  ) {
    throw new Error('Secuencia de observaciones ambigua.');
  }
  return { ...source, events, responses };
}

// Determina si el corte cae dentro de un intervalo de respuesta habilitado.
function activeAtCut(events: Event[]) {
  let state: 'pending' | 'active' | 'suspended' = 'pending';
  for (const event of events) {
    switch (event.kind) {
      case 'start':
        if (state !== 'pending') return false;
        state = 'active';
        break;
      case 'pause':
      case 'interrupt':
        if (state !== 'active') return false;
        state = 'suspended';
        break;
      case 'resume':
        if (state !== 'suspended') return false;
        state = 'active';
        break;
      case 'skip':
      case 'complete':
        return false;
      default:
        if (state !== 'active') return false;
    }
  }
  return state === 'active';
}

function checkedOrder(activity: string, response: Response, attempt: Event[], value: Observation) {
  const code = cognitiveCodes.find((c) => c === activity);
  if (!code || !response.answer || !/^([1-6]\.){0,3}[1-6]$/.test(response.answer)) return false;
  const parts = response.answer.split('.');
  const count = cognitiveSize(code, response.item);
  const max = code === 'target' ? 6 : code === 'instructions' ? 4 : count;
  if (parts.length !== count || new Set(parts).size !== count || parts.some((n) => Number(n) > max))
    return false;
  const edits = attempt.filter((e) => e.kind === 'edits');
  const exposures = attempt.filter((e) => e.kind === 'exposure');
  if (edits.length > 1 || exposures.length > 1 || (code !== 'memory' && exposures.length))
    return false;
  const changes = edits[0] && eventNumber(edits[0]);
  if (changes !== undefined) value.edits = changes;
  else value.reason = 'missing_context';
  if (code === 'memory') {
    const ms = exposures[0] && eventNumber(exposures[0]);
    if (ms === undefined || (edits[0] && exposures[0]!.n >= edits[0].n)) return false;
    value.exposureMs = ms;
  }
  return true;
}

function checkedPath(activity: string, response: Response, attempt: Event[], value: Observation) {
  const code = technologyCodes.find((c) => c === activity);
  if (!code) return false;
  const map = campusMap(code, response.item);
  let state = 'home';
  let steps = 0;
  for (const [index, event] of attempt.entries()) {
    if (event.kind === 'tech_time' && attempt[index - 1]?.kind !== 'tech_step') return false;
    if (event.kind !== 'tech_step') continue;
    const [move, destination, extra] = (event.detail ?? '').split('/');
    if (!move || !destination || extra !== undefined || map[state]?.actions[move] !== destination)
      return false;
    const interval = attempt[index + 1];
    if (interval?.kind !== 'tech_time' || eventNumber(interval) === undefined)
      value.reason = 'missing_context';
    steps++;
    state = destination;
  }
  // Los intervalos por paso ya están incluidos en duration_ms.
  value.steps = steps;
  return map[state]?.result === response.answer;
}

function checkActivity(def: Definition, response: Response, events: Event[], value: Observation) {
  if (def.station === 'visual' || def.station === 'auditory') {
    const limit =
      def.activity === 'pairs' ? 2 : ['symbols', 'difference'].includes(def.activity) ? 4 : 3;
    if (
      !response.answer ||
      !/^option_[1-4]$/.test(response.answer) ||
      Number(response.answer.at(-1)) > limit
    )
      return false;
    const plays = events.filter((e) => e.kind === 'listen' || e.kind === 'replay');
    if (def.station === 'visual') return plays.length === 0;
    if (plays[0]?.kind !== 'listen' || plays.slice(1).some((e) => e.kind !== 'replay'))
      return false;
    value.replays = plays.length - 1;
    return true;
  }
  const presentations = events.filter((e) => e.kind === 'present' || e.kind === 'restart');
  const last = presentations.at(-1);
  if (
    !last ||
    presentations[0]?.kind !== 'present' ||
    presentations.slice(1).some((e) => e.kind !== 'restart')
  )
    return false;
  const attempt = events.filter((e) => e.n >= last.n);
  if (attempt.some((e) => e.kind === 'interrupt' || e.kind === 'pause')) return false;
  if (
    attempt.some(
      (e) =>
        ['present', 'restart', 'presentation_mode'].includes(e.kind) &&
        !layout.test(e.detail ?? ''),
    )
  )
    return false;
  value.restarts = presentations.length - 1;
  if (def.station === 'cognitive') return checkedOrder(def.activity, response, attempt, value);
  return checkedPath(def.activity, response, attempt, value);
}

export function observeItem(def: Definition, source: Source, item: number): Observation {
  const answers = source.responses.filter((r) => r.item === item);
  const response = answers[0];
  const events = source.events.filter((e) => e.item === item);
  const skipped = events.filter((e) => e.kind === 'skip_item');
  const bulk = source.events.find((e) => e.kind === 'skip');
  if (answers.length > 1 || skipped.length > 1 || (response && skipped.length)) return invalid;
  if (!response || response.answer === null) {
    const comparison = 'unavailable';
    const context = events.length
      ? {
          helpCount: events.filter((e) => e.kind === 'help').length,
          interruptions: events.filter((e) => e.kind === 'interrupt').length,
        }
      : {};
    if (skipped.length)
      return { coverage: 'skipped_item', reason: 'omitted', comparison, ...context };
    if (bulk && source.state === 'skipped')
      return { coverage: 'skipped_activity', reason: 'omitted', comparison, ...context };
    const interrupted = events.some((e) => e.kind === 'interrupt');
    return {
      coverage: interrupted ? 'interrupted' : 'missing',
      reason: 'incomplete',
      comparison,
      ...context,
    };
  }
  if (response.cut > source.events.length || !response.answer || (bulk && response.cut >= bulk.n))
    return invalid;
  const timeline = source.events.slice(0, response.cut);
  const atCut = timeline.filter((e) => e.item === item);
  if (!activeAtCut(timeline)) return invalid;
  const adaptations = new Set<string>();
  for (const e of atCut) {
    if (e.kind !== 'adaptation_on' && e.kind !== 'adaptation_off') continue;
    if (!e.detail || !['text_enlargement', 'contrast', 'linear'].includes(e.detail)) return invalid;
    if (e.kind === 'adaptation_on') adaptations.add(e.detail);
    else adaptations.delete(e.detail);
  }
  const value: Observation = {
    coverage: 'answered',
    reason: 'observed',
    comparison: 'unavailable',
    helpCount: atCut.filter((e) => e.kind === 'help').length,
    interruptions: atCut.filter((e) => e.kind === 'interrupt').length,
    adaptations: [...adaptations].sort(),
  };
  if (!checkActivity(def, response, atCut, value)) return invalid;
  if (response.ms === null || !validMs(response.ms)) value.reason = 'missing_time';
  else value.activeMs = response.ms;
  return value;
}
