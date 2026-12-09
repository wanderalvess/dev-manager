import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { HttpResponseData } from '../../shared/httpClientTypes';
import { httpRequest } from '../../main/utils/httpRequest';
import type { RunnerSettings } from '../../main/services/apiScenarios/apiWtaAuth';
import { resolveHttpClientAuth, sanitizeHttpClientResponse } from './httpClientMcpUtils';

vi.mock('../../main/utils/httpRequest', () => ({ httpRequest: vi.fn() }));

const settings: RunnerSettings = {
  wtaUrl: 'http://localhost:8889',
  wtaLogin: 'TEST_USER',
  wtaPassword: 'fake-password'
};

const httpResponseContaining = (token: string, password: string): HttpResponseData => ({
  id: 'response',
  status: 200,
  statusText: 'OK',
  durationMs: 12,
  sizeBytes: 40,
  headers: { 'set-cookie': `suukie=${token}` },
  body: JSON.stringify({ accessToken: token, password, message: 'ok' }),
  isJson: true,
  contentType: 'application/json',
  timestamp: 1,
  requestSnapshot: {
    method: 'GET',
    url: 'http://localhost:8889/api',
    headers: [{ id: 'auth', key: 'Authorization', value: `Bearer ${token}`, enabled: true }],
    params: [],
    body: { mode: 'none' },
    auth: { type: 'bearer', token, password }
  }
});

describe('MCP HTTP auth resolution', () => {
  beforeEach(() => vi.mocked(httpRequest).mockReset());

  it('preserves legacy token behavior when authMode is omitted', async () => {
    const result = await resolveHttpClientAuth(undefined, 'manual-token', settings);
    expect(result).toMatchObject({ ok: true, token: 'manual-token', secrets: ['manual-token'] });
  });

  it('authenticates against the configured WTA URL and includes the session cookie', async () => {
    vi.mocked(httpRequest).mockResolvedValueOnce({
      ok: true,
      status: 200,
      text: async () => JSON.stringify({ accessToken: 'settings-token' })
    } as never);

    const result = await resolveHttpClientAuth('settings-wta', undefined, settings);

    expect(result).toMatchObject({
      ok: true,
      token: 'settings-token',
      cookie: 'suukie=settings-token'
    });
    expect(result.ok && result.secrets).toContain('settings-token');
    expect(result.ok && result.secrets).toContain('fake-password');
    expect(httpRequest).toHaveBeenCalledWith(
      'http://localhost:8889/winthor/autenticacao/v1/login',
      expect.objectContaining({ method: 'POST' })
    );
  });

  it('rejects a manual token combined with settings auth without logging in', async () => {
    const result = await resolveHttpClientAuth('settings-wta', 'manual-token', settings);

    expect(result).toMatchObject({ ok: false });
    expect(httpRequest).not.toHaveBeenCalled();
  });

  it('returns an auth error when the configured login is rejected', async () => {
    vi.mocked(httpRequest).mockResolvedValueOnce({
      ok: false,
      status: 401,
      text: async () => '{}'
    } as never);

    expect(await resolveHttpClientAuth('settings-wta', undefined, settings)).toMatchObject({ ok: false });
  });

  it('falls back to the saved token when no WTA login is configured', async () => {
    const result = await resolveHttpClientAuth('settings-wta', undefined, { wtaAuthToken: 'suukie=saved-token' });

    expect(result).toMatchObject({ ok: true, token: 'saved-token', cookie: 'suukie=saved-token' });
    expect(httpRequest).not.toHaveBeenCalled();
  });
});

describe('sanitizeHttpClientResponse', () => {
  it('redacts known secrets from the request snapshot, headers, and body', () => {
    const result = sanitizeHttpClientResponse(
      httpResponseContaining('settings-token', 'fake-password'),
      ['settings-token', 'fake-password']
    );

    expect(JSON.stringify(result)).not.toContain('settings-token');
    expect(JSON.stringify(result)).not.toContain('fake-password');
    expect(result.headers['set-cookie']).toBe('***');
    expect(result.status).toBe(200);
    expect(result.body).toContain('"message":"ok"');
  });

  it('redacts short secrets in JSON credential fields and exact text bodies', () => {
    const result = sanitizeHttpClientResponse(
      httpResponseContaining('tok', 'pw'),
      ['tok', 'pw']
    );

    expect(JSON.parse(result.body)).toMatchObject({ accessToken: '***', password: '***', message: 'ok' });

    const exactSecret = sanitizeHttpClientResponse({ ...httpResponseContaining('tok', 'pw'), body: 'pw' }, ['pw']);
    expect(exactSecret.body).toBe('***');
  });
});
