// Flujo local integrado. El navegador usa un proveedor Auth de ensayo y el SDK real.
// La API ejecuta las RPC contra el clúster temporal, nunca contra datos del proyecto.
import assert from 'node:assert/strict';
import { Buffer } from 'node:buffer';
import console from 'node:console';
import { once } from 'node:events';
import { env } from 'node:process';
import { fileURLToPath, URL } from 'node:url';
import { chromium, devices, expect } from '@playwright/test';
import express from 'express';
import { createApp } from '../dist/app.js';
import { readEnvironment } from '../dist/config/environment.js';

export async function mobileFlow(
  sql,
  uid,
  auditory = false,
  cognitive = false,
  technological = false,
  indicatorPort,
) {
  const user = {
    id: uid,
    email: 'visual95@example.invalid',
    email_confirmed_at: new Date().toISOString(),
    aud: 'authenticated',
    role: 'authenticated',
    app_metadata: {},
    user_metadata: {},
  };
  const expires = Math.floor(Date.now() / 1000) + 3600;
  const token = [
    { alg: 'HS256', typ: 'JWT' },
    { sub: uid, exp: expires, aud: 'authenticated' },
    'test',
  ]
    .map((v) => Buffer.from(JSON.stringify(v)).toString('base64url'))
    .join('.');
  const adapter = express();
  adapter.use(express.json());
  adapter.use(async (req, res) => {
    if (req.headers.authorization !== 'Bearer ' + token) return res.sendStatus(401);
    if (req.path === '/auth/v1/user') return res.json(user);
    const body = req.body ?? {};
    const filter = (key) => String(req.query[key] ?? '').replace(/^eq\./, '');
    try {
      const result = await sql.begin(async (tx) => {
        await tx`SELECT set_config('request.jwt.claim.sub',${uid},true)`;
        await tx`SET LOCAL ROLE authenticated`;
        switch (req.path.split('/').pop()) {
          case 'uscan_my_access':
            return (await tx`SELECT * FROM public.uscan_my_access()`)[0];
          case 'uscan_station_catalog':
            return tx`SELECT * FROM public.uscan_station_catalog()`;
          case 'uscan_versions':
            return tx`SELECT * FROM public.uscan_versions() WHERE purpose=${filter('purpose')} ORDER BY effective_at DESC LIMIT 1`;
          case 'uscan_consents':
            return tx`SELECT * FROM public.uscan_consents() WHERE version_id=${filter('version_id')} ORDER BY decided_at DESC LIMIT 1`;
          case 'uscan_decide':
            return (
              await tx`SELECT public.uscan_decide(${body.p_version},${body.p_decision}) id`
            )[0].id;
          case 'uscan_start':
            return (await tx`SELECT public.uscan_start(${body.p_consent}) id`)[0].id;
          case 'uscan_sessions':
            if (filter('id') && !filter('consent_id'))
              return tx`select * from public.uscan_sessions() where id=${filter('id')}`;
            if (filter('id'))
              return tx`select * from public.uscan_sessions() where id=${filter('id')} and consent_id=${filter('consent_id')}`;
            return tx`SELECT * FROM public.uscan_sessions() ORDER BY started_at DESC LIMIT 1`;
          case 'uscan_participation_v1':
            return tx`select * from public.uscan_participation_v1(${body.p_session})`;
          case 'uscan_station':
            return (
              await tx`SELECT public.uscan_station(${body.p_session},${body.p_station},${body.p_finish}) id`
            )[0].id;
          case 'uscan_runs':
            return tx`SELECT * FROM public.uscan_runs() WHERE screening_id=${filter('screening_id')}`;
          case 'uscan_auditory_v1':
            return (
              await tx`SELECT public.uscan_auditory_v1(${body.p_session},${body.p_command === null ? null : tx.json(body.p_command)}) result`
            )[0].result;
          case 'uscan_cognitive_v1':
            return (
              await tx`SELECT public.uscan_cognitive_v1(${body.p_session},${body.p_command === null ? null : tx.json(body.p_command)}) result`
            )[0].result;
          case 'uscan_technological_v1':
            return (
              await tx`SELECT public.uscan_technological_v1(${body.p_session},${body.p_command === null ? null : tx.json(body.p_command)}) result`
            )[0].result;
          case 'uscan_end':
            await tx`SELECT public.uscan_end(${body.p_session},${body.p_state})`;
            return null;
          case 'uscan_visual_v1':
            return (
              await tx`SELECT public.uscan_visual_v1(${body.p_session},${body.p_command === null ? null : tx.json(body.p_command)}) result`
            )[0].result;
          default:
            throw new Error('RPC inesperada');
        }
      });
      res.json(result);
    } catch (e) {
      console.error('Adaptador local', req.path, e.code);
      res.status(400).json({ code: e.code ?? 'local' });
    }
  });
  const provider = adapter.listen(0, '127.0.0.1');
  await once(provider, 'listening');
  const origin = 'http://127.0.0.1:4173';
  const dist = fileURLToPath(new URL('../../pwa/test-results/mobile-dist/', import.meta.url));
  const server = express();
  const project = {
    url: 'http://127.0.0.1:' + provider.address().port,
    key: 'test',
  };
  const api = createApp(readEnvironment({ NODE_ENV: 'test' }), project);
  server.use((req, res, next) => (req.path.startsWith('/api/') ? api(req, res, next) : next()));
  server.use(express.static(dist));
  server.get('/{*path}', (_req, res) => res.sendFile(dist + 'index.html'));
  const site = server.listen(4173, '127.0.0.1');
  let browser;
  try {
    await once(site, 'listening');
    browser = await chromium.launch({ channel: env.PLAYWRIGHT_CHANNEL ?? 'msedge' });
    const context = await browser.newContext({
      ...devices['Pixel 5'],
      serviceWorkers: 'allow',
      baseURL: origin,
    });
    const page = await context.newPage();
    page.setDefaultTimeout(8000);
    await context.route('**/*', (route) => {
      const request = route.request(),
        url = new URL(request.url());
      if (url.origin === origin) return route.continue();
      if (url.origin === 'https://uscan-test.example.invalid') {
        if (url.pathname === '/auth/v1/token' && request.postDataJSON().email === user.email)
          return route.fulfill({
            json: {
              user,
              access_token: token,
              refresh_token: 'test_only',
              expires_at: expires,
              expires_in: 3600,
              token_type: 'bearer',
            },
          });
        if (url.pathname === '/auth/v1/user') return route.fulfill({ json: user });
      }
      return route.abort();
    });
    const button = (name) => page.getByRole('button', { name, exact: true });
    await page.goto('/');
    await page.evaluate(async () => {
      await globalThis.navigator.serviceWorker.ready;
    });
    await page.goto('/autorizaciones');
    await page.getByLabel('Correo electrónico').fill(user.email);
    await page.getByLabel('Contraseña', { exact: true }).fill('OnlyTest-Pwa95');
    await button('Iniciar sesión').tap();
    const consent = page.getByRole('region', { name: 'Tamizaje', exact: true });
    await consent.getByRole('button', { name: 'Aceptar' }).tap();
    await button('Confirmar decisión').tap();
    await expect(consent).toContainText('Autorización aceptada');
    await page.getByRole('link', { name: 'Mi recorrido', exact: true }).tap();
    await button('Iniciar recorrido').tap();
    await expect(page.getByText('Sesión en curso.')).toBeVisible();
    await button('Visual Pendiente').tap();
    await button('Entrar en la estación').tap();
    const visualLoaded = () =>
      page.evaluate(() =>
        globalThis.performance
          .getEntriesByType('resource')
          .some((r) => /\/VisualPage-[^/]+\.js$/.test(new URL(r.name).pathname)),
      );
    assert.equal(await visualLoaded(), false);
    await page.getByText('Continuar en la estación visual').tap();
    await page.getByText(/Práctica opcional/).tap();
    assert.equal(await visualLoaded(), true);
    await button('Círculo').tap();
    await button('Volver a las actividades').tap();
    for (const name of [
      'Encuentra el símbolo',
      'Lee el aviso',
      'Distingue el mensaje',
      'Encuentra la diferencia',
    ]) {
      await page.getByText(name, { exact: true }).tap();
      if (name === 'Lee el aviso') {
        await button('Pausar').tap();
        await expect(page.getByText('Reanudar · 0/3')).toBeVisible();
        await page.reload();
        await page.getByText(name, { exact: true }).tap();
        await button('Ampliar').tap();
      }
      for (const item of [0, 1, 2]) {
        await expect(
          page.getByText('Ejercicios resueltos u omitidos · ' + item + ' de 3'),
        ).toBeVisible();
        await page.locator('.exercise-options button').first().tap();
        await button('Confirmar respuesta').tap();
      }
      await expect(page.getByText('Explora a tu ritmo')).toBeVisible();
    }
    await button('Confirmar finalización').tap();
    await expect(page.getByText(/Participación completa/)).toBeVisible();
    await page.getByText('Volver a Mi recorrido').tap();
    await expect(page.getByText('1 de 4 estaciones completadas')).toBeVisible();
    await page.reload();
    await expect(button('Visual Completada')).toBeVisible();
    if (auditory) {
      await button('Auditiva Pendiente').tap();
      await button('Entrar en la estación').tap();
      const opened = page.waitForResponse(
        (r) => r.url().endsWith('/auditory') && r.request().method() === 'GET',
      );
      await page.getByText('Continuar en la estación auditiva').tap();
      const response = await opened;
      assert.equal(response.status(), 200);
      assert.equal(response.headers()['cache-control'], 'no-store');
      const endpoint = response.url();
      assert.equal((await context.request.get(endpoint)).status(), 401);
      const invalid = await context.request.post(endpoint, {
        headers: { Authorization: 'Bearer ' + token },
        data: {
          kind: 'answer',
          code: 'pairs',
          key: uid,
          item: 1,
          answer: 'option_3',
          ms: 5,
          adaptations: [],
        },
      });
      assert.equal(invalid.status(), 400);
      const check = async () => {
        await button('Reproducir audio').tap();
        await button('Lo escucho cómodamente').tap();
      };
      await check();
      for (const name of [
        'Identifica el sonido',
        'Distingue los sonidos',
        'Escucha el mensaje',
        'Sigue la secuencia',
      ]) {
        await page.getByText(name, { exact: true }).tap();
        if (name === 'Identifica el sonido') {
          await button('Pausar').tap();
          await expect(page.getByText('Reanudar · 0/3')).toBeVisible();
          await page.reload();
          await check();
          await page.getByText(name, { exact: true }).tap();
          await button('Ampliar').tap();
          await button('Necesito ayuda').tap();
          await button('Volver al ejercicio').tap();
        }
        for (const n of [0, 1, 2]) {
          await expect(
            page.getByText('Ejercicios resueltos u omitidos · ' + n + ' de 3'),
          ).toBeVisible();
          await button('Reproducir audio').tap();
          const choice = page.locator('.exercise-options button').first();
          await expect(choice).toBeEnabled();
          if (!n) await button('Repetir audio').tap();
          await choice.tap();
          await button('Confirmar respuesta').tap();
        }
        await expect(page.getByText('Explora a tu ritmo')).toBeVisible();
      }
      await button('Confirmar finalización').tap();
      await expect(page.getByText(/Participación completa/)).toBeVisible();
      await page.getByText('Volver a Mi recorrido').tap();
      await expect(page.getByText('2 de 4 estaciones completadas')).toBeVisible();
      await page.reload();
      await expect(button('Auditiva Completada')).toBeVisible();
      const [events] =
        await sql`SELECT count(*) FILTER(WHERE e.kind='listen')::int plays,count(*) FILTER(WHERE e.kind='replay')::int repeats,count(*) FILTER(WHERE e.kind='help')::int helps,count(*) FILTER(WHERE e.kind='adaptation_on')::int adaptations FROM uscan.interaction_events e JOIN uscan.activity_runs a ON a.id=e.activity_run_id JOIN uscan.station_runs r ON r.id=a.run_id JOIN uscan.stations st ON st.id=r.station_id JOIN uscan.screenings s ON s.id=r.screening_id JOIN uscan.consents c ON c.id=s.consent_id JOIN uscan.students t ON t.id=c.student_id WHERE t.user_id=${uid} AND st.code='auditory'`;
      assert.deepEqual({ ...events }, { plays: 12, repeats: 4, helps: 1, adaptations: 1 });
      console.info('PWA auditiva local', events, 'progreso 2/4.');
    }
    if (cognitive) {
      await button('Cognitiva Pendiente').tap();
      await button('Entrar en la estación').tap();
      const opened = page.waitForResponse(
        (r) => r.url().endsWith('/cognitive') && r.request().method() === 'GET',
      );
      await page.getByText('Continuar en la estación cognitiva').tap();
      const response = await opened;
      assert.equal(response.status(), 200);
      assert.equal(response.headers()['cache-control'], 'no-store');
      const endpoint = response.url();
      assert.equal((await context.request.get(endpoint)).status(), 401);
      const invalid = await context.request.post(endpoint, {
        headers: { Authorization: 'Bearer ' + token },
        data: {
          kind: 'answer',
          code: 'memory',
          key: uid,
          item: 1,
          answer: '1.1',
          ms: 5,
          edits: 2,
          attempt: uid,
          layout: 'compact.grid.base.standard',
          adaptations: [],
        },
      });
      assert.equal(invalid.status(), 400);
      for (const [name, answers] of Object.entries({
        'Sigue las instrucciones': ['2', '3.1', '4.2.3'],
        'Recuerda la secuencia': ['2.1', '3.1.2', '2.4.1.3'],
        'Encuentra el objetivo': ['2', '5', '4'],
        'Organiza los pasos': ['2.3.1', '3.1.4.2', '4.2.1.3'],
      })) {
        await page.getByText(name, { exact: true }).tap();
        for (const [n, answer] of answers.entries()) {
          await expect(
            page.getByText('Ejercicios resueltos u omitidos · ' + n + ' de 3'),
          ).toBeVisible();
          await button('Iniciar ejercicio').tap();
          if (name === 'Recuerda la secuencia') {
            await expect(page.locator('.memory-order li')).toHaveCount(n + 2);
            await button('Ocultar y responder').tap();
            if (n === 0) {
              await button('Reiniciar y volver a ver la secuencia').tap();
              await button('Ocultar y responder').tap();
            }
            await expect(page.locator('.memory-order')).toHaveCount(0);
          }
          for (const id of answer.split('.'))
            await page
              .locator('.picker-bank button')
              .nth(Number(id) - 1)
              .tap();
          await button('Confirmar respuesta').tap();
        }
        await expect(page.getByText('Explora a tu ritmo')).toBeVisible();
      }
      await button('Confirmar finalización').tap();
      await expect(page.getByText(/Participación completa/)).toBeVisible();
      await page.getByText('Volver a Mi recorrido').tap();
      await expect(page.getByText('3 de 4 estaciones completadas')).toBeVisible();
      await page.reload();
      await expect(button('Cognitiva Completada')).toBeVisible();
      console.info('PWA cognitiva local, 12 respuestas, reinicio de memoria y progreso 3/4.');
    }
    if (technological) {
      await button('Tecnológica Pendiente').tap();
      await button('Entrar en la estación').tap();
      await page.getByText('Continuar en la estación tecnológica').tap();
      const scenarios = {
        'Encuentra tu destino': [
          ['Clases', 'Horario', 'Elegir esta página'],
          ['Todas las páginas', 'Recursos académicos', 'Elegir esta página'],
          ['Vida universitaria', 'Bienestar', 'Elegir esta página'],
        ],
        'Completa tu solicitud': [
          ['text:LUNA', 'Revisar solicitud'],
          ['select:maps', 'radio:Tarde', 'Revisar'],
          ['text:204', 'Revisar solicitud'],
        ],
        'Entrega tu actividad': [
          ['Guía.pdf', 'Revisar'],
          ['Proyectos', 'Plano.pdf', 'Revisar'],
          [
            'Proyectos',
            'Plano.pdf',
            'Adjuntar o reemplazar',
            'Informe.pdf',
            'Adjuntar o reemplazar',
            'Revisar',
          ],
        ],
        'Configura tu entorno': [
          ['Todas las páginas', 'Agenda', 'Elegir esta página'],
          ['Día', 'Guardar vista simulada'],
          ['radio:Tarde', 'select:workshop', 'Aplicar filtros'],
        ],
      };
      for (const [name, items] of Object.entries(scenarios)) {
        await page.getByText(name, { exact: true }).tap();
        for (const steps of items) {
          await button('Iniciar ejercicio').tap();
          for (const step of steps) {
            if (step.startsWith('text:')) await page.getByRole('textbox').fill(step.slice(5));
            else if (step.startsWith('select:'))
              await page.getByRole('combobox').selectOption(step.slice(7));
            else if (step.startsWith('radio:'))
              await page.getByRole('radio', { name: step.slice(6), exact: true }).check();
            else await button(step).tap();
          }
          await button('Confirmar respuesta').tap();
        }
      }
      await button('Confirmar finalización').tap();
      await expect(page.getByText(/Participación completa/)).toBeVisible();
      await page.getByText('Volver a Mi recorrido').tap();
      await expect(page.getByText('4 de 4 estaciones completadas')).toBeVisible();
      if (indicatorPort) {
        await button('Finalizar recorrido').tap();
        await expect(page.getByRole('heading', { name: 'Recorrido finalizado' })).toBeVisible();
        await page.getByRole('link', { name: 'Ver mi participación' }).tap();
        await expect(page.getByText('12 de 12 ejercicios respondidos')).toHaveCount(4);
        for (const name of ['Visual', 'Auditiva', 'Cognitiva', 'Tecnológica']) {
          await page.getByRole('link', { name: new RegExp('^' + name) }).tap();
          await expect(page.getByText('Respondiste 3 de 3 ejercicios.')).toHaveCount(4);
          await page.getByRole('link', { name: 'Volver a mi participación' }).tap();
        }
        await page.reload();
        await expect(page.getByRole('link', { name: 'Elegir un recorrido' })).toBeVisible();
        await page.getByRole('link', { name: 'Elegir un recorrido' }).tap();
        await page.getByRole('button', { name: / · Finalizada/ }).tap();
        await button('Ver mi participación de esta sesión').tap();
        await expect(page.getByText('12 de 12 ejercicios respondidos')).toHaveCount(4);
        await context.setOffline(true);
        await expect(page.getByText('12 de 12 ejercicios respondidos')).toHaveCount(0);
        await page.getByRole('link', { name: 'Opciones de apoyo', exact: true }).tap();
        await expect(page.getByRole('heading', { name: 'Bienestar Universitario' })).toBeVisible();
        await context.setOffline(false);
        console.info('PWA sin red: participación oculta y orientación pública accesible.');
      } else {
        await button('Finalizar recorrido').tap();
        await page.waitForURL('**/recorrido/finalizacion');
        await page.goto('/recorrido');
        await expect(page.getByText(/Has finalizado el recorrido/)).toBeVisible();
      }
    }
    const clean = await page.evaluate(async () => {
      const cached = await Promise.all(
        (await globalThis.caches.keys()).map(async (key) =>
          (await globalThis.caches.open(key)).keys(),
        ),
      );
      return (
        !!globalThis.navigator.serviceWorker.controller &&
        cached.flat().length > 0 &&
        !cached.flat().some((req) => new URL(req.url).pathname.startsWith('/api/'))
      );
    });
    assert.ok(clean);
    const [stats] =
      await sql`SELECT count(*)::int n FROM uscan.responses a JOIN uscan.station_runs r ON r.id=a.run_id JOIN uscan.screenings s ON s.id=r.screening_id JOIN uscan.consents c ON c.id=s.consent_id JOIN uscan.students t ON t.id=c.student_id WHERE t.user_id=${uid} AND r.completed_at IS NOT NULL`;
    assert.equal(stats.n, technological ? 48 : cognitive ? 36 : auditory ? 24 : 12);
    if (indicatorPort) {
      const { testMobileIndicators } = await import('./indicator-integration.mjs');
      await testMobileIndicators(sql, indicatorPort, uid, project, token);
    }
    console.info(
      'PWA móvil local: ingreso de ensayo, consentimiento, respuestas y avance confirmados al recargar y caché privada vacía.',
    );
  } finally {
    await browser?.close();
    await Promise.all([provider, site].map((s) => new Promise((resolve) => s.close(resolve))));
  }
}
