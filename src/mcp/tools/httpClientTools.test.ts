import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import type { ConfigService } from '../../main/services/ConfigService';
import type { HttpClientService } from '../../main/services/HttpClientService';
import type { HttpCollectionService } from '../../main/services/HttpCollectionService';
import type { HttpExecutionRequest, HttpResponseData } from '../../shared/httpClientTypes';
import type { AppSettings } from '../../shared/types';
import { httpRequest } from '../../main/utils/httpRequest';
import { registerHttpClientTools } from './httpClientTools';

vi.mock('../../main/utils/httpRequest', () => ({ httpRequest: vi.fn() }));

type Handler = (args: Record<string, unknown>) => Promise<unknown>;

const settings = {
  wtaUrl: 'http://localhost:8889',
  wtaLogin: 'TEST_USER',
  wtaPassword: 'fake-password'
} as AppSettings;

const httpResponse = (): HttpResponseData => ({
  id: 'response',
  status: 200,
  statusText: 'OK',
  durationMs: 12,
  sizeBytes: 40,
  headers: { 'set-cookie': 'suukie=settings-token' },
  body: JSON.stringify({ accessToken: 'settings-token', password: 'fake-password', message: 'ok' }),
  isJson: true,
  contentType: 'application/json',
  timestamp: 1
});

function createHarness() {
  const handlers = new Map<string, Handler>();
  const server = {
    registerTool: (name: string, _config: unknown, handler: Handler) => handlers.set(name, handler)
  } as unknown as McpServer;
  const executeRequest = vi.fn(async (_request: HttpExecutionRequest) => httpResponse());
  const httpClientService = { executeRequest } as unknown as HttpClientService;
  const httpCollectionService = { getCollections: vi.fn(), getEnvironments: vi.fn() } as unknown as HttpCollectionService;
  const getSettings = vi.fn(() => settings);
  const configService = { getSettings } as unknown as Pick<ConfigService, 'getSettings'>;

  registerHttpClientTools(server, httpClientService, httpCollectionService, configService);

  return { handlers, executeRequest, getSettings };
}

function requestHandler(handlers: Map<string, Handler>): Handler {
  const handler = handlers.get('http_send_request');
  if (!handler) throw new Error('http_send_request handler was not registered');
  return handler;
}

describe('http_send_request MCP auth', () => {
  beforeEach(() => vi.mocked(httpRequest).mockReset());

  it('uses WTA settings and redacts credentials from the returned response', async () => {
    vi.mocked(httpRequest).mockResolvedValueOnce({
      ok: true,
      status: 200,
      text: async () => JSON.stringify({ accessToken: 'settings-token' })
    } as never);
    const { handlers, executeRequest, getSettings } = createHarness();

    const result = await requestHandler(handlers)({
      method: 'GET',
      url: 'http://localhost:8889/api',
      authMode: 'settings-wta'
    });

    expect(getSettings).toHaveBeenCalledOnce();
    const sent = executeRequest.mock.calls[0][0];
    expect(sent.request.auth).toEqual({ type: 'bearer', token: 'settings-token' });
    expect(sent.request.headers).toContainEqual(
      expect.objectContaining({ key: 'Cookie', value: 'suukie=settings-token' })
    );
    expect(JSON.stringify(result)).not.toContain('settings-token');
    expect(JSON.stringify(result)).not.toContain('fake-password');
  });

  it('does not send the target request when settings authentication fails', async () => {
    vi.mocked(httpRequest).mockResolvedValueOnce({
      ok: false,
      status: 401,
      text: async () => '{}'
    } as never);
    const { handlers, executeRequest } = createHarness();

    const result = await requestHandler(handlers)({
      method: 'GET',
      url: 'http://localhost:8889/api',
      authMode: 'settings-wta'
    });

    expect(executeRequest).not.toHaveBeenCalled();
    expect(JSON.stringify(result)).not.toContain('fake-password');
  });

  it('preserves explicit-token and anonymous behavior when authMode is omitted', async () => {
    const { handlers, executeRequest } = createHarness();
    const handler = requestHandler(handlers);

    await handler({ method: 'GET', url: 'http://localhost:8889/api', token: 'manual-token' });
    await handler({ method: 'GET', url: 'http://localhost:8889/api' });

    expect(executeRequest.mock.calls[0][0].request.auth).toEqual({ type: 'bearer', token: 'manual-token' });
    expect(executeRequest.mock.calls[1][0].request.auth).toEqual({ type: 'none' });
    expect(httpRequest).not.toHaveBeenCalled();
  });
});
