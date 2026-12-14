// Generación local, fuera de Vite. No distribuye el motor de voz.
// El argumento es la ruta a espeak-ng.js de @echogarden/espeak-ng-emscripten 0.3.5.
import { mkdir, writeFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
import assert from 'node:assert/strict';

const engine = await (await import(pathToFileURL(process.argv[2]))).default();
const voice = new engine.eSpeakNGWorker();
assert.equal(voice.set_voice('es-419'), 0);
voice.set_rate(148);
voice.set_volume(65);
const rate = voice.get_samplerate();
const folder = new URL('../src/features/screening/auditory/audio/', import.meta.url);
await mkdir(folder, { recursive: true });
const render = (seconds, fn) =>
  Array.from({ length: Math.round(seconds * rate) }, (_, i) => fn(i / rate));
const silence = render(0.32, () => 0);
const wave = (f, t) => Math.sin(2 * Math.PI * f * t);
const hit = (f, decay, duration, overtones) =>
  render(
    duration,
    (t) =>
      Math.min(1, t * 120, (duration - t) * 80) *
      Math.exp(-decay * t) *
      (wave(f, t) + overtones.reduce((sum, k, i) => sum + (wave(f * k, t) * 0.48) / (i + 1), 0)),
  );
const bell = hit(720, 4, 1.1, [2.7, 3.8, 4.3]);
const knock = hit(170, 29, 0.22, [1.43, 2.7, 4.1]);
const knocks = [...knock, ...knock, ...knock];
const alert = [...hit(510, 6, 0.36, [2]), ...hit(765, 5, 0.62, [2])];
const example = hit(440, 4, 1, [2, 3]);
const join = (...sounds) => sounds.flatMap((s) => [...s, ...silence]);
function say(text) {
  const result = [];
  voice.synthesize(text, (samples) => {
    result.push(...samples);
    return false;
  });
  assert.ok(result.length > rate);
  return result;
}
const tracks = [
  example,
  bell,
  knocks,
  alert,
  join(knock, knock),
  join(bell, knock),
  join(alert, alert),
  say('La clase de hoy será en la sala dos.'),
  say('Para entrar al laboratorio, presenta tu carné.'),
  say('La biblioteca cierra a las seis de la tarde.'),
  join(knock, bell, knock),
  join(bell, knock, knock),
  join(knock, knock, bell),
  join(example, example),
];
for (const [i, data] of tracks.entries()) {
  const peak = data.reduce((m, x) => Math.max(m, Math.abs(x)), 0);
  assert.ok(peak > 0);
  const audio = Buffer.alloc(44 + data.length * 2);
  audio.write('RIFF');
  audio.writeUInt32LE(audio.length - 8, 4);
  audio.write('WAVEfmt ', 8);
  audio.writeUInt32LE(16, 16);
  audio.writeUInt16LE(1, 20);
  audio.writeUInt16LE(1, 22);
  audio.writeUInt32LE(rate, 24);
  audio.writeUInt32LE(rate * 2, 28);
  audio.writeUInt16LE(2, 32);
  audio.writeUInt16LE(16, 34);
  audio.write('data', 36);
  audio.writeUInt32LE(audio.length - 44, 40);
  data.forEach((x, n) => audio.writeInt16LE(Math.round((x / peak) * 8500), 44 + n * 2));
  await writeFile(new URL('v1-' + i + '.wav', folder), audio);
}
