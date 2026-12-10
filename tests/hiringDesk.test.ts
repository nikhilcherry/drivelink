import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { handleRequest } from '../supabase/functions/hiring-desk/index';

const SUPABASE_URL = 'https://example.supabase.co';
const SERVICE_KEY = 'test-service-role-key';
const ORIGIN = 'https://www.drivelink.tech';
const LIVE_TOKEN = 'a'.repeat(64);
const DEAD_TOKEN = 'b'.repeat(64);
const APP_UUID = '11111111-2222-3333-4444-555555555555';

const realFetch = globalThis.fetch;

interface RecordedCall {
  url: string;
  path: string;
  method: string;
  headers: Record<string, string>;
  body: unknown;
}

function hex(buf: ArrayBuffer): string {
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

async function sha256(value: string): Promise<string> {
  return hex(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(value)));
}

async function pbkdf2(password: string, salt: string, iterations: number): Promise<string> {
  const key = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(password),
    'PBKDF2',
    false,
    ['deriveBits'],
  );
  const bits = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', salt: new TextEncoder().encode(salt), iterations, hash: 'SHA-256' },
    key,
    256,
  );
  return hex(bits);
}

function makeRequest(body: unknown, opts: { method?: string; origin?: string; ip?: string; rawBody?: string } = {}) {
  const method = opts.method ?? 'POST';
  const headers: Record<string, string> = {
    'content-type': 'application/json',
    'x-forwarded-for': opts.ip ?? '203.0.113.10',
  };
  if (opts.origin !== undefined) headers.origin = opts.origin;
  else headers.origin = ORIGIN;

  return new Request('https://example.supabase.co/functions/v1/hiring-desk', {
    method,
    headers,
    body: method === 'POST' ? (opts.rawBody ?? JSON.stringify(body)) : undefined,
  });
}

function jsonResponse(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

function installFetchMock(
  responder: (call: RecordedCall) => Response | Promise<Response>,
) {
  const calls: RecordedCall[] = [];
  const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input);
    const path = url.startsWith(`${SUPABASE_URL}/rest/v1/`)
      ? url.slice(`${SUPABASE_URL}/rest/v1/`.length)
      : url.startsWith(`${SUPABASE_URL}/`)
        ? url.slice(`${SUPABASE_URL}/`.length)
        : url;
    const method = (init?.method ?? 'GET').toUpperCase();
    const headers = (init?.headers ?? {}) as Record<string, string>;
    const body = typeof init?.body === 'string' ? JSON.parse(init.body) : undefined;
    const recorded: RecordedCall = { url, path, method, headers, body };
    calls.push(recorded);
    return await responder(recorded);
  });
  globalThis.fetch = fetchMock as unknown as typeof fetch;
  return { calls, fetchMock };
}

function restCalls(calls: RecordedCall[]): RecordedCall[] {
  return calls.filter((c) => c.url.startsWith(`${SUPABASE_URL}/rest/v1/`));
}

function isExpiredSweep(call: RecordedCall): boolean {
  return call.method === 'DELETE' && call.path.startsWith('desk_sessions?expires_at=lt.');
}

beforeEach(() => {
  process.env.SUPABASE_URL = SUPABASE_URL;
  process.env.SUPABASE_SERVICE_ROLE_KEY = SERVICE_KEY;
  delete (globalThis as any).EdgeRuntime;
});

afterEach(() => {
  globalThis.fetch = realFetch;
  delete process.env.SUPABASE_URL;
  delete process.env.SUPABASE_SERVICE_ROLE_KEY;
  delete (globalThis as any).EdgeRuntime;
  vi.restoreAllMocks();
});

describe('HTTP framing and CORS', () => {
  it('handles OPTIONS preflight and echoes allowlisted origins', async () => {
    const res = await handleRequest(makeRequest(null, { method: 'OPTIONS', origin: 'http://localhost:3000' }));
    expect(res.status).toBe(200);
    expect(res.headers.get('Access-Control-Allow-Origin')).toBe('http://localhost:3000');
  });

  it('rejects non-POST methods with 405 and falls back to default origin', async () => {
    const res = await handleRequest(makeRequest(null, { method: 'GET', origin: 'https://evil.example' }));
    expect(res.status).toBe(405);
    expect(res.headers.get('Access-Control-Allow-Origin')).toBe('https://www.drivelink.tech');
  });

  it('returns 400 on malformed JSON', async () => {
    const res = await handleRequest(makeRequest(null, { rawBody: '{not-json' }));
    expect(res.status).toBe(400);
    expect(await res.json()).toEqual({ error: 'Bad request.' });
  });
});

describe('status and setup', () => {
  it('status makes 1 PostgREST call and reports setup state', async () => {
    const deadline = new Date(Date.now() + 3600_000).toISOString();
    const { calls } = installFetchMock(() =>
      jsonResponse([{ password_hash: null, salt: null, iterations: 1000, setup_deadline: deadline }]),
    );

    const res = await handleRequest(makeRequest({ action: 'status' }));
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({
      needs_setup: true,
      setup_open: true,
      setup_deadline: deadline,
    });
    expect(restCalls(calls)).toHaveLength(1);
  });

  it('setup makes 3 blocking PostgREST calls and defers expired-session sweep', async () => {
    const deadline = new Date(Date.now() + 3600_000).toISOString();
    let resolveSweep!: (r: Response) => void;
    const sweepPending = new Promise<Response>((resolve) => {
      resolveSweep = resolve;
    });
    const waitUntil = vi.fn();
    (globalThis as any).EdgeRuntime = { waitUntil };

    const { calls } = installFetchMock((call) => {
      if (call.method === 'GET' && call.path.startsWith('desk_auth?')) {
        return jsonResponse([{ password_hash: null, salt: null, iterations: 1000, setup_deadline: deadline }]);
      }
      if (call.method === 'PATCH' && call.path.startsWith('desk_auth?')) {
        return new Response(null, { status: 204 });
      }
      if (call.method === 'POST' && call.path === 'desk_sessions') {
        return new Response(null, { status: 201 });
      }
      if (isExpiredSweep(call)) {
        return sweepPending;
      }
      throw new Error(`Unexpected call: ${call.method} ${call.path}`);
    });

    const res = await handleRequest(makeRequest({ action: 'setup', password: 'super-secret-password' }));
    expect(res.status).toBe(200);
    const data = await res.json();
    expect(data.token).toHaveLength(64);
    expect(data.expires_at).toBeTruthy();

    // Response returned before the background sweep settled.
    expect(waitUntil).toHaveBeenCalledTimes(1);
    const blocking = restCalls(calls).filter((c) => !isExpiredSweep(c));
    expect(blocking.map((c) => `${c.method} ${c.path.split('?')[0]}`)).toEqual([
      'GET desk_auth',
      'PATCH desk_auth',
      'POST desk_sessions',
    ]);

    resolveSweep(new Response(null, { status: 204 }));
    await waitUntil.mock.calls[0][0];
  });
});

describe('login', () => {
  const salt = '0'.repeat(64);
  const password = 'correct-horse-battery';
  const iterations = 1000;

  it('runs attempt + auth reads in parallel, skips clearFails when no attempt row exists, and defers sweep (2 sequential rounds)', async () => {
    const password_hash = await pbkdf2(password, salt, iterations);
    const waitUntil = vi.fn();
    (globalThis as any).EdgeRuntime = { waitUntil };

    let sawBothRoundOneReads = false;
    let resolveAttempt!: (r: Response) => void;
    let resolveAuth!: (r: Response) => void;
    let roundOneStarted = 0;

    let resolveSweep!: (r: Response) => void;
    const sweepPending = new Promise<Response>((resolve) => {
      resolveSweep = resolve;
    });

    const { calls } = installFetchMock((call) => {
      if (call.method === 'GET' && call.path.startsWith('desk_login_attempts?')) {
        roundOneStarted++;
        return new Promise<Response>((resolve) => {
          resolveAttempt = resolve;
          if (roundOneStarted === 2) {
            sawBothRoundOneReads = true;
            resolveAttempt(jsonResponse([]));
            resolveAuth(jsonResponse([{ password_hash, salt, iterations, setup_deadline: new Date().toISOString() }]));
          }
        });
      }
      if (call.method === 'GET' && call.path.startsWith('desk_auth?')) {
        roundOneStarted++;
        return new Promise<Response>((resolve) => {
          resolveAuth = resolve;
          if (roundOneStarted === 2) {
            sawBothRoundOneReads = true;
            resolveAttempt(jsonResponse([]));
            resolveAuth(jsonResponse([{ password_hash, salt, iterations, setup_deadline: new Date().toISOString() }]));
          }
        });
      }
      if (call.method === 'POST' && call.path === 'desk_sessions') {
        return new Response(null, { status: 201 });
      }
      if (isExpiredSweep(call)) {
        return sweepPending;
      }
      throw new Error(`Unexpected call: ${call.method} ${call.path}`);
    });

    const res = await handleRequest(makeRequest({ action: 'login', password }));
    expect(res.status).toBe(200);
    const data = await res.json();
    expect(data.token).toHaveLength(64);
    expect(data.expires_at).toBeTruthy();

    expect(sawBothRoundOneReads).toBe(true);
    expect(waitUntil).toHaveBeenCalledTimes(1);

    // No DELETE desk_login_attempts because there was no prior attempt row.
    const blocking = restCalls(calls).filter((c) => !isExpiredSweep(c));
    expect(blocking.map((c) => `${c.method} ${c.path.split('?')[0]}`)).toEqual([
      'GET desk_login_attempts',
      'GET desk_auth',
      'POST desk_sessions',
    ]);

    resolveSweep(new Response(null, { status: 204 }));
    await waitUntil.mock.calls[0][0];
  });

  it('runs clearFails and issueSession in parallel when a prior attempt row exists', async () => {
    const password_hash = await pbkdf2(password, salt, iterations);
    const waitUntil = vi.fn();
    (globalThis as any).EdgeRuntime = { waitUntil };

    let sawBothRoundTwoWrites = false;
    let roundTwoStarted = 0;
    let resolveClear!: (r: Response) => void;
    let resolveInsert!: (r: Response) => void;

    const { calls } = installFetchMock((call) => {
      if (call.method === 'GET' && call.path.startsWith('desk_login_attempts?')) {
        return jsonResponse([
          { ip: '203.0.113.10', fails: 2, first_fail_at: new Date().toISOString(), locked_until: null },
        ]);
      }
      if (call.method === 'GET' && call.path.startsWith('desk_auth?')) {
        return jsonResponse([{ password_hash, salt, iterations, setup_deadline: new Date().toISOString() }]);
      }
      if (call.method === 'DELETE' && call.path.startsWith('desk_login_attempts?')) {
        roundTwoStarted++;
        return new Promise<Response>((resolve) => {
          resolveClear = resolve;
          if (roundTwoStarted === 2) {
            sawBothRoundTwoWrites = true;
            resolveClear(new Response(null, { status: 204 }));
            resolveInsert(new Response(null, { status: 201 }));
          }
        });
      }
      if (call.method === 'POST' && call.path === 'desk_sessions') {
        roundTwoStarted++;
        return new Promise<Response>((resolve) => {
          resolveInsert = resolve;
          if (roundTwoStarted === 2) {
            sawBothRoundTwoWrites = true;
            resolveClear(new Response(null, { status: 204 }));
            resolveInsert(new Response(null, { status: 201 }));
          }
        });
      }
      if (isExpiredSweep(call)) {
        return new Response(null, { status: 204 });
      }
      throw new Error(`Unexpected call: ${call.method} ${call.path}`);
    });

    const res = await handleRequest(makeRequest({ action: 'login', password }));
    expect(res.status).toBe(200);
    expect(sawBothRoundTwoWrites).toBe(true);
    expect(waitUntil).toHaveBeenCalledTimes(1);

    const blocking = restCalls(calls).filter((c) => !isExpiredSweep(c));
    expect(blocking.map((c) => `${c.method} ${c.path.split('?')[0]}`)).toEqual([
      'GET desk_login_attempts',
      'GET desk_auth',
      'DELETE desk_login_attempts',
      'POST desk_sessions',
    ]);
  });

  it('reuses the fetched attempt row in recordFail on wrong password without re-fetching', async () => {
    const password_hash = await pbkdf2(password, salt, iterations);
    const firstFailAt = new Date(Date.now() - 60_000).toISOString();

    const { calls } = installFetchMock((call) => {
      if (call.method === 'GET' && call.path.startsWith('desk_login_attempts?')) {
        return jsonResponse([
          { ip: '203.0.113.10', fails: 7, first_fail_at: firstFailAt, locked_until: null },
        ]);
      }
      if (call.method === 'GET' && call.path.startsWith('desk_auth?')) {
        return jsonResponse([{ password_hash, salt, iterations, setup_deadline: new Date().toISOString() }]);
      }
      if (call.method === 'POST' && call.path === 'desk_login_attempts') {
        return new Response(null, { status: 201 });
      }
      throw new Error(`Unexpected call: ${call.method} ${call.path}`);
    });

    const res = await handleRequest(makeRequest({ action: 'login', password: 'wrong-password' }));
    expect(res.status).toBe(401);
    expect(await res.json()).toEqual({ error: 'Wrong password.' });

    const allRest = restCalls(calls);
    expect(allRest.map((c) => `${c.method} ${c.path.split('?')[0]}`)).toEqual([
      'GET desk_login_attempts',
      'GET desk_auth',
      'POST desk_login_attempts',
    ]);
    // 8th failure should increment count from reused row and set locked_until.
    const failWrite = allRest[2].body as { fails: number; first_fail_at: string; locked_until: string | null };
    expect(failWrite.fails).toBe(8);
    expect(failWrite.first_fail_at).toBe(firstFailAt);
    expect(failWrite.locked_until).not.toBeNull();
  });

  it('returns 429 for a locked IP without hashing the password', async () => {
    const password_hash = await pbkdf2(password, salt, iterations);
    const deriveSpy = vi.spyOn(crypto.subtle, 'deriveBits');

    const { calls } = installFetchMock((call) => {
      if (call.method === 'GET' && call.path.startsWith('desk_login_attempts?')) {
        return jsonResponse([
          {
            ip: '203.0.113.10',
            fails: 8,
            first_fail_at: new Date().toISOString(),
            locked_until: new Date(Date.now() + 10 * 60_000).toISOString(),
          },
        ]);
      }
      if (call.method === 'GET' && call.path.startsWith('desk_auth?')) {
        return jsonResponse([{ password_hash, salt, iterations, setup_deadline: new Date().toISOString() }]);
      }
      throw new Error(`Unexpected call: ${call.method} ${call.path}`);
    });

    const res = await handleRequest(makeRequest({ action: 'login', password }));
    expect(res.status).toBe(429);
    expect(await res.json()).toEqual({ error: 'Too many attempts. Try again in 10 min.' });
    expect(deriveSpy).not.toHaveBeenCalled();
    expect(restCalls(calls)).toHaveLength(2);
  });

  it('catches and logs background sweep failures when EdgeRuntime is unavailable', async () => {
    const password_hash = await pbkdf2(password, salt, iterations);
    const errSpy = vi.spyOn(console, 'error').mockImplementation(() => {});

    installFetchMock((call) => {
      if (call.method === 'GET' && call.path.startsWith('desk_login_attempts?')) return jsonResponse([]);
      if (call.method === 'GET' && call.path.startsWith('desk_auth?')) {
        return jsonResponse([{ password_hash, salt, iterations, setup_deadline: new Date().toISOString() }]);
      }
      if (call.method === 'POST' && call.path === 'desk_sessions') return new Response(null, { status: 201 });
      if (isExpiredSweep(call)) return Promise.reject(new Error('network blip'));
      throw new Error(`Unexpected call: ${call.method} ${call.path}`);
    });

    const res = await handleRequest(makeRequest({ action: 'login', password }));
    expect(res.status).toBe(200);
    // Let the rejected background promise flush through its .catch handler.
    await new Promise((r) => setTimeout(r, 0));
    expect(errSpy).toHaveBeenCalledWith('[hiring-desk] background task failed', expect.any(Error));
  });
});

describe('logout', () => {
  it('validates and deletes a live session in 1 conditional DELETE', async () => {
    const tokenHash = await sha256(LIVE_TOKEN);
    const { calls } = installFetchMock((call) => {
      if (call.method === 'DELETE' && call.path.startsWith(`desk_sessions?token_hash=eq.${tokenHash}&expires_at=gt.`)) {
        return jsonResponse([{ token_hash: tokenHash }]);
      }
      throw new Error(`Unexpected call: ${call.method} ${call.path}`);
    });

    const res = await handleRequest(makeRequest({ action: 'logout', token: LIVE_TOKEN }));
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ ok: true });
    expect(restCalls(calls)).toHaveLength(1);
    expect(calls[0].headers.Prefer).toBe('return=representation');
  });

  it('returns 401 when no live session row matches the conditional DELETE', async () => {
    const { calls } = installFetchMock(() => jsonResponse([]));

    const res = await handleRequest(makeRequest({ action: 'logout', token: DEAD_TOKEN }));
    expect(res.status).toBe(401);
    expect(await res.json()).toEqual({ error: 'Session expired. Sign in again.' });
    expect(restCalls(calls)).toHaveLength(1);
  });

  it('returns 401 with 0 PostgREST calls for a missing or malformed token', async () => {
    const { calls } = installFetchMock(() => {
      throw new Error('Should not hit PostgREST');
    });

    const res = await handleRequest(makeRequest({ action: 'logout', token: 'short' }));
    expect(res.status).toBe(401);
    expect(await res.json()).toEqual({ error: 'Session expired. Sign in again.' });
    expect(restCalls(calls)).toHaveLength(0);
  });
});

describe('authenticated actions with consolidated validSession PATCH', () => {
  async function mockWithLiveSession(
    handler: (call: RecordedCall) => Response | Promise<Response>,
  ) {
    const liveHash = await sha256(LIVE_TOKEN);
    return installFetchMock((call) => {
      if (call.method === 'PATCH' && call.path.startsWith('desk_sessions?')) {
        if (call.path.includes(`token_hash=eq.${liveHash}&expires_at=gt.`)) {
          return jsonResponse([{ token_hash: liveHash }]);
        }
        return jsonResponse([]);
      }
      return handler(call);
    });
  }

  it('rejects expired sessions with 401 in 1 conditional PATCH', async () => {
    const { calls } = await mockWithLiveSession(() => {
      throw new Error('Should not reach action handler');
    });

    const res = await handleRequest(makeRequest({ action: 'list', token: DEAD_TOKEN }));
    expect(res.status).toBe(401);
    expect(await res.json()).toEqual({ error: 'Session expired. Sign in again.' });
    expect(restCalls(calls)).toHaveLength(1);
    expect(calls[0].method).toBe('PATCH');
    expect(calls[0].headers.Prefer).toBe('return=representation');
  });

  it('list makes 2 PostgREST calls (PATCH desk_sessions + GET applications)', async () => {
    const sample = [{ id: APP_UUID, full_name: 'Ada Lovelace', status: 'new' }];
    const { calls } = await mockWithLiveSession((call) => {
      if (call.method === 'GET' && call.path.startsWith('applications?')) {
        return jsonResponse(sample);
      }
      throw new Error(`Unexpected call: ${call.method} ${call.path}`);
    });

    const res = await handleRequest(makeRequest({ action: 'list', token: LIVE_TOKEN }));
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ applications: sample });
    expect(restCalls(calls).map((c) => `${c.method} ${c.path.split('?')[0]}`)).toEqual([
      'PATCH desk_sessions',
      'GET applications',
    ]);
  });

  it('update makes 2 PostgREST calls (PATCH desk_sessions + PATCH applications)', async () => {
    const updated = { id: APP_UUID, status: 'shortlisted', remarks: 'Strong systems fit' };
    const { calls } = await mockWithLiveSession((call) => {
      if (call.method === 'PATCH' && call.path === `applications?id=eq.${APP_UUID}`) {
        return jsonResponse([updated]);
      }
      throw new Error(`Unexpected call: ${call.method} ${call.path}`);
    });

    const res = await handleRequest(
      makeRequest({ action: 'update', token: LIVE_TOKEN, id: APP_UUID, status: 'shortlisted', remarks: 'Strong systems fit' }),
    );
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ application: updated });
    expect(restCalls(calls).map((c) => `${c.method} ${c.path.split('?')[0]}`)).toEqual([
      'PATCH desk_sessions',
      'PATCH applications',
    ]);
  });

  it('delete makes 2 PostgREST calls (PATCH desk_sessions + DELETE applications)', async () => {
    const { calls } = await mockWithLiveSession((call) => {
      if (call.method === 'DELETE' && call.path === `applications?id=eq.${APP_UUID}`) {
        return new Response(null, { status: 204 });
      }
      throw new Error(`Unexpected call: ${call.method} ${call.path}`);
    });

    const res = await handleRequest(makeRequest({ action: 'delete', token: LIVE_TOKEN, id: APP_UUID }));
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ ok: true });
    expect(restCalls(calls).map((c) => `${c.method} ${c.path.split('?')[0]}`)).toEqual([
      'PATCH desk_sessions',
      'DELETE applications',
    ]);
  });

  it('resume_url makes 2 PostgREST calls plus 1 storage sign call', async () => {
    const { calls } = await mockWithLiveSession((call) => {
      if (call.method === 'GET' && call.path === `applications?id=eq.${APP_UUID}&select=resume_path`) {
        return jsonResponse([{ resume_path: '2026/ada-resume.pdf' }]);
      }
      if (call.method === 'POST' && call.path === 'storage/v1/object/sign/resumes/2026/ada-resume.pdf') {
        return jsonResponse({ signedURL: '/object/sign/resumes/2026/ada-resume.pdf?token=abc' });
      }
      throw new Error(`Unexpected call: ${call.method} ${call.path}`);
    });

    const res = await handleRequest(makeRequest({ action: 'resume_url', token: LIVE_TOKEN, id: APP_UUID }));
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({
      url: `${SUPABASE_URL}/storage/v1/object/sign/resumes/2026/ada-resume.pdf?token=abc&download=ada-resume.pdf`,
    });
    expect(restCalls(calls).map((c) => `${c.method} ${c.path.split('?')[0]}`)).toEqual([
      'PATCH desk_sessions',
      'GET applications',
    ]);
    expect(calls).toHaveLength(3);
  });

  it('change_password makes 5 blocking PostgREST calls and defers expired-session sweep', async () => {
    const salt = '1'.repeat(64);
    const iterations = 1000;
    const password_hash = await pbkdf2('old-password-123', salt, iterations);
    const waitUntil = vi.fn();
    (globalThis as any).EdgeRuntime = { waitUntil };

    const { calls } = await mockWithLiveSession((call) => {
      if (call.method === 'GET' && call.path.startsWith('desk_auth?')) {
        return jsonResponse([{ password_hash, salt, iterations, setup_deadline: new Date().toISOString() }]);
      }
      if (call.method === 'PATCH' && call.path === 'desk_auth?id=eq.true') {
        return new Response(null, { status: 204 });
      }
      if (call.method === 'DELETE' && call.path === 'desk_sessions?token_hash=neq.__none__') {
        return new Response(null, { status: 204 });
      }
      if (call.method === 'POST' && call.path === 'desk_sessions') {
        return new Response(null, { status: 201 });
      }
      if (isExpiredSweep(call)) {
        return new Response(null, { status: 204 });
      }
      throw new Error(`Unexpected call: ${call.method} ${call.path}`);
    });

    const res = await handleRequest(
      makeRequest({
        action: 'change_password',
        token: LIVE_TOKEN,
        current: 'old-password-123',
        next: 'new-password-456',
      }),
    );
    expect(res.status).toBe(200);
    const data = await res.json();
    expect(data.token).toHaveLength(64);
    expect(waitUntil).toHaveBeenCalledTimes(1);

    const blocking = restCalls(calls).filter((c) => !isExpiredSweep(c));
    expect(blocking.map((c) => `${c.method} ${c.path.split('?')[0]}`)).toEqual([
      'PATCH desk_sessions',
      'GET desk_auth',
      'PATCH desk_auth',
      'DELETE desk_sessions',
      'POST desk_sessions',
    ]);
  });

  it('returns 400 on unknown action after validating session in 1 PATCH', async () => {
    const { calls } = await mockWithLiveSession(() => {
      throw new Error('Unexpected call');
    });

    const res = await handleRequest(makeRequest({ action: 'bogus', token: LIVE_TOKEN }));
    expect(res.status).toBe(400);
    expect(await res.json()).toEqual({ error: 'Unknown action.' });
    expect(restCalls(calls)).toHaveLength(1);
  });
});
