import { createHash } from 'node:crypto';
import { stations } from '../src/features/screening/stations';
import type { Page } from '@playwright/test';

export const testEmail = 'participante@example.invalid';
export const testPassword = 'SoloPruebas-42';
const storageKey = 'sb-uscan-test-auth-token';
export function testSession(expired = false) {
  const now = Math.floor(Date.now() / 1000),
    exp = expired ? now - 300 : now + 3600;
  const user = {
    id: '00000000-0000-4000-8000-000000000091',
    aud: 'authenticated',
    role: 'authenticated',
    email: testEmail,
    email_confirmed_at: '2026-01-01T00:00:00Z',
    user_metadata: {},
    app_metadata: { provider: 'email' },
    created_at: '2026-01-01T00:00:00Z',
  };
  const token =
    [
      { alg: 'HS256', typ: 'JWT' },
      { sub: user.id, exp, iat: now, aud: 'authenticated' },
    ]
      .map((body) => Buffer.from(JSON.stringify(body)).toString('base64url'))
      .join('.') + '.dGVzdA';
  return {
    user,
    access_token: token,
    token_type: 'bearer',
    refresh_token: 'local-fixture-refresh',
    expires_in: 3600,
    expires_at: exp,
  };
}
export async function mockAuth(page: Page, initial?: 'student' | 'expired') {
  const state = {
    student: true,
    advisor: false,
    coordinator: false,
    refresh: true,
    refreshes: 0,
    updates: 0,
    logouts: 0,
    challenge: '',
    exchanges: 0,
    directSignup: true,
    signups: 0,
  };
  if (initial)
    await page.addInitScript(
      ({ key, session }) => {
        if (!sessionStorage.getItem('fixture-started')) {
          localStorage.setItem(key, JSON.stringify(session));
          sessionStorage.setItem('fixture-started', '1');
        }
      },
      { key: storageKey, session: testSession(initial === 'expired') },
    );
  await page.route('**/api/v1/consents/screening/access', (route) =>
    route.fulfill({ status: 403, json: {} }),
  );
  await page.route('**/api/v1/journey', (route) =>
    route.fulfill({
      json: {
        data: {
          authorized: false,
          session: null,
          completed: 0,
          total: 4,
          stations: stations.map((s, i) => ({
            id: '20000000-0000-4000-8000-00000000000' + i,
            code: s.id,
            name: s.name,
            state: 'pending',
          })),
        },
      },
    }),
  );
  await page.route('**/api/v1/auth/access', async (route) => {
    const token = route.request().headers().authorization;
    await route.fulfill({
      status: token?.startsWith('Bearer ') ? 200 : 401,
      json: {
        data: { student: state.student, advisor: state.advisor, coordinator: state.coordinator },
      },
    });
  });
  await page.route('https://uscan-test.example.invalid/auth/v1/**', async (route) => {
    const req = route.request(),
      url = new URL(req.url()),
      grant = url.searchParams.get('grant_type');
    if (url.pathname.endsWith('/settings')) {
      return route.fulfill({
        json: { mailer_autoconfirm: state.directSignup, disable_signup: false },
      });
    }
    const body = req.postDataJSON() ?? {};
    const error = (code: string) =>
      route.fulfill({
        status: 400,
        headers: {
          'x-supabase-api-version': '2024-01-01',
          'access-control-expose-headers': 'x-supabase-api-version',
        },
        json: { code, message: code },
      });
    if (url.pathname.endsWith('/token')) {
      if (grant === 'password' && (body.email !== testEmail || body.password !== testPassword))
        return error('invalid_credentials');
      if (grant === 'refresh_token') {
        state.refreshes++;
        if (!state.refresh) return error('refresh_token_not_found');
      }
      if (grant === 'pkce') {
        const challenge = createHash('sha256')
          .update(body.code_verifier ?? '')
          .digest('base64url');
        if (!state.challenge || challenge !== state.challenge || body.auth_code !== 'test-code')
          return error('bad_code_verifier');
        state.exchanges++;
        state.challenge = '';
      }
      return route.fulfill({ json: testSession() });
    }
    if (url.pathname.endsWith('/signup')) {
      state.signups++;
      return route.fulfill({ json: testSession() });
    }
    if (url.pathname.endsWith('/recover')) {
      state.challenge = body.code_challenge;
      return route.fulfill({ json: {} });
    }
    if (url.pathname.endsWith('/user')) {
      if (req.method() === 'PUT') state.updates++;
      return route.fulfill({ json: testSession().user });
    }
    if (url.pathname.endsWith('/logout')) {
      state.logouts++;
      return route.fulfill({ status: 204 });
    }
    return route.abort();
  });
  return state;
}
