# MCP HTTP Settings Authentication Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Allow `http_send_request` to authenticate with the WTA credentials saved in Hub settings without exposing the password or access token in its result.

**Architecture:** Add an opt-in `authMode: "settings-wta"` to the MCP HTTP tool and resolve it using the same WTA token helper as API Scenario validation. Sanitize the returned HTTP snapshot at the MCP boundary; keep `HttpClientService` and existing calls backward compatible.

**Tech Stack:** TypeScript, Zod, Vitest, MCP SDK, existing `ConfigService` and `wtaToken` helper.

---

## Files and responsibilities

- Create `src/mcp/tools/httpClientMcpUtils.ts`: resolve the selected auth mode and redact known secrets from the HTTP response snapshot returned by MCP.
- Create `src/mcp/tools/httpClientMcpUtils.test.ts`: cover auth mode compatibility, saved WTA authentication/fallback, auth failure, and redaction.
- Modify `src/mcp/tools/httpClientTools.ts`: expose `authMode`, obtain settings, call the utility, and send the request.
- Modify `src/mcp/index.ts`: inject the existing `configService` into `registerHttpClientTools`.
- Modify `docs/MCP_TOOLS.md`, add `src/renderer/src/components/help/faq/httpMcpFaq.tsx` and register it in `helpData.tsx`, and update `CHANGELOG.md`: document the new opt-in behavior.

Do not modify `HttpClientService.ts` (319 lines; the repository limit is 300 lines per touched code file). Its existing request execution and history behavior are reused.

### Task 1: Add tested MCP HTTP auth and redaction utilities

**Files:**
- Create: `src/mcp/tools/httpClientMcpUtils.ts`
- Test: `src/mcp/tools/httpClientMcpUtils.test.ts`

- [ ] **Step 1: Write unit tests for auth resolution and redaction**

Import `httpRequest`, `RunnerSettings`, `HttpResponseData`, and both utilities, then set up the network mock and configuration fixture:

```ts
vi.mock('../../main/utils/httpRequest', () => ({ httpRequest: vi.fn() }));

const settings: RunnerSettings = {
  wtaUrl: 'http://localhost:8889',
  wtaLogin: 'TEST_USER',
  wtaPassword: 'fake-password'
};

beforeEach(() => vi.mocked(httpRequest).mockReset());
```

This keeps the existing `wtaToken` helper under test without network access.

```ts
it('preserves legacy token behavior when authMode is omitted', async () => {
  const result = await resolveHttpClientAuth(undefined, 'manual-token', settings);
  expect(result).toMatchObject({ ok: true, token: 'manual-token', secrets: ['manual-token'] });
});

it('uses settings WTA auth and a session cookie when requested', async () => {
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

it('does not resolve settings auth when a manual token is also supplied', async () => {
  const result = await resolveHttpClientAuth('settings-wta', 'manual-token', settings);
  expect(result).toMatchObject({ ok: false });
  expect(httpRequest).not.toHaveBeenCalled();
});

it('returns an auth error when settings contain no usable token', async () => {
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
```

Define this typed response factory for the redaction test:

```ts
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
```

No real network calls or real credentials belong in tests.

- [ ] **Step 2: Run the utility tests and confirm they fail**

Run: `npx vitest run src/mcp/tools/httpClientMcpUtils.test.ts`

Expected: FAIL because the utility module and exported functions do not exist yet.

- [ ] **Step 3: Implement auth resolution and response redaction**

Export `McpHttpAuthMode = 'none' | 'bearer' | 'settings-wta'` and `resolveHttpClientAuth(authMode, token, settings)`. Its implementation is:

```ts
export async function resolveHttpClientAuth(
  authMode: McpHttpAuthMode | undefined,
  token: string | undefined,
  settings: RunnerSettings
): Promise<McpHttpAuthResult> {
  const mode = authMode ?? (token ? 'bearer' : 'none');
  if (mode === 'none') return { ok: true, secrets: [] };
  if (mode === 'bearer') {
    if (!token) return { ok: false, error: 'Informe o token para autenticação Bearer.' };
    return { ok: true, token, secrets: [token] };
  }
  if (token) return { ok: false, error: 'Não informe token manual com authMode settings-wta.' };

  const secrets: string[] = [];
  const settingsToken = await wtaToken(settings, () => {}, secrets);
  if (!settingsToken) return { ok: false, error: 'Não foi possível autenticar com as credenciais WTA das Configurações.' };
  if (!secrets.includes(settingsToken)) secrets.push(settingsToken);
  return { ok: true, token: settingsToken, cookie: `suukie=${settingsToken}`, secrets };
}
```

Define `McpHttpAuthResult` as a discriminated union: success has `ok: true`, optional `token` and `cookie`, plus `secrets: string[]`; failure has `ok: false` and `error: string`. When mode is omitted, a provided token retains the existing token-based authentication and no token remains anonymous.

Export `sanitizeHttpClientResponse(result, secrets)`. Clone the `HttpResponseData`; redact request auth `token`/`password`, request headers named `Authorization`, `Proxy-Authorization`, `Cookie`, or `Set-Cookie`, and response headers with those names. Apply `maskSecrets(text, secrets, Math.max(text.length, 1), true)` to URL, non-sensitive header values, params, body, and error so known secrets and token-shaped JSON fields are hidden without truncating the evidence. Use this implementation shape:

```ts
export function sanitizeHttpClientResponse(result: HttpResponseData, secrets: string[]): HttpResponseData {
  const safe = structuredClone(result);
  const redactText = (text: string) => maskSecrets(text, secrets, Math.max(text.length, 1), true);
  const sensitiveHeader = /^(authorization|proxy-authorization|cookie|set-cookie)$/i;

  if (safe.requestSnapshot) {
    const request = safe.requestSnapshot;
    request.url = redactText(request.url);
    for (const header of request.headers ?? []) {
      header.value = sensitiveHeader.test(header.key) ? '***' : redactText(header.value);
    }
    for (const param of request.params ?? []) param.value = redactText(param.value);
    if (request.body?.raw) request.body.raw = redactText(request.body.raw);
    for (const field of request.body?.formData ?? []) field.value = redactText(field.value);
    if (request.auth?.token) request.auth.token = '***';
    if (request.auth?.password) request.auth.password = '***';
  }
  safe.headers = Object.fromEntries(
    Object.entries(safe.headers).map(([name, value]) => [name, sensitiveHeader.test(name) ? '***' : redactText(value)])
  );
  safe.body = redactText(safe.body);
  if (safe.error) safe.error = redactText(safe.error);
  return safe;
}
```

- [ ] **Step 4: Run utility tests**

Run: `npx vitest run src/mcp/tools/httpClientMcpUtils.test.ts`

Expected: PASS.

### Task 2: Wire opt-in settings auth into `http_send_request`

**Files:**
- Modify: `src/mcp/tools/httpClientTools.ts`
- Modify: `src/mcp/index.ts`
- Test: `src/mcp/tools/httpClientTools.test.ts`

- [ ] **Step 1: Add handler tests using a fake MCP server**

Capture `registerTool` calls in a `Map<string, handler>` and invoke the `http_send_request` handler directly. Verify:

1. `authMode: 'settings-wta'` calls `configService.getSettings()`, passes the resolved token and session cookie to `executeRequest`, and the returned MCP content does not contain the fake token.
2. Failed auth returns an MCP error and does not call `executeRequest`.
3. Omitting `authMode` with `token` preserves the existing token behavior; omitting both preserves anonymous behavior.

Use this typed registration capture in the test setup:

```ts
type Handler = (args: Record<string, unknown>) => Promise<unknown>;
const handlers = new Map<string, Handler>();
const server = {
  registerTool: (name: string, _config: unknown, handler: Handler) => handlers.set(name, handler)
} as never;
```

Set `configService.getSettings()` to return `settings`; mock `httpRequest` to return a successful login with `accessToken: 'settings-token'`; mock `executeRequest` to return `httpResponseContaining('settings-token', 'fake-password')`. Invoke `handlers.get('http_send_request')` with a GET and assert that the captured `HttpRequestItem.auth.token` is `settings-token`, the request headers contain `Cookie: suukie=settings-token`, and `JSON.stringify(toolResult)` contains neither fake secret. Repeat with a 401 login response and assert that `executeRequest` was not called.

- [ ] **Step 2: Run the handler tests and confirm they fail**

Run: `npx vitest run src/mcp/tools/httpClientTools.test.ts`

Expected: FAIL because the handler does not yet accept settings auth or a `ConfigService` dependency.

- [ ] **Step 3: Wire auth mode, configuration and sanitization**

Add optional `authMode` to the input schema and a `Pick<ConfigService, 'getSettings'>` dependency to `registerHttpClientTools`. The handler flow must be:

```ts
const auth = await resolveHttpClientAuth(authMode, token, configService.getSettings());
if (!auth.ok) return fail(auth.error);

const requestHeaders = Object.entries(headers).map(([key, value], idx) => ({
  id: `h-${idx}`,
  key,
  value,
  enabled: true
}));
if (auth.cookie) requestHeaders.push({ id: 'wta-cookie', key: 'Cookie', value: auth.cookie, enabled: true });

const request: HttpRequestItem = {
  id: 'mcp-call',
  name: `${method} ${url}`,
  method: method as HttpMethod,
  url,
  params: [],
  headers: requestHeaders,
  body: { mode: body ? bodyMode : 'none', raw: body },
  auth: auth.token ? { type: 'bearer', token: auth.token } : { type: 'none' }
};
const result = await httpClientService.executeRequest({
  request,
  environmentVariables: variables,
  activeToken: auth.token
});
return ok(sanitizeHttpClientResponse(result, auth.secrets));
```

Pass the existing `configService` from `src/mcp/index.ts`. Do not change the default `http_login_winthor` contract or any existing caller that omits `authMode`.

- [ ] **Step 4: Run focused MCP HTTP tests**

Run: `npx vitest run src/mcp/tools/httpClientMcpUtils.test.ts src/mcp/tools/httpClientTools.test.ts src/main/services/HttpClientService.test.ts`

Expected: PASS, including legacy explicit-token tests.

### Task 3: Document the MCP option and verify the build

**Files:**
- Modify: `docs/MCP_TOOLS.md`
- Modify: `src/renderer/src/components/help/helpData.tsx`
- Add: `src/renderer/src/components/help/faq/httpMcpFaq.tsx`
- Modify: `CHANGELOG.md`

- [ ] **Step 1: Document the tool contract**

In the API Studio MCP section, state that `http_send_request` accepts `authMode: "settings-wta"` to use the saved WTA credentials/token, while omitted mode preserves the current behavior. Add a prompt example that requests the saved WTA login without including credentials. Add a dedicated FAQ module describing the MCP option and secret masking, and register it in the help-data aggregator. Add an `[Não lançado]` changelog entry under **Adicionado**.

- [ ] **Step 2: Review all changed code and docs**

Read the surrounding lines in every changed file. Confirm no secrets appear in docs, no unrelated diff was introduced, and every changed code file remains at or below 300 lines.

- [ ] **Step 3: Run targeted tests and build**

Run: `npx vitest run src/mcp/tools/httpClientMcpUtils.test.ts src/mcp/tools/httpClientTools.test.ts src/main/services/HttpClientService.test.ts`

Expected: PASS.

Run: `npm run build`

Expected: TypeScript and Vite build both complete successfully.

- [ ] **Step 4: Commit the implementation**

```powershell
git add -- src/mcp/tools/httpClientMcpUtils.ts src/mcp/tools/httpClientMcpUtils.test.ts src/mcp/tools/httpClientTools.ts src/mcp/tools/httpClientTools.test.ts src/mcp/index.ts docs/MCP_TOOLS.md src/renderer/src/components/help/faq/httpMcpFaq.tsx src/renderer/src/components/help/helpData.tsx CHANGELOG.md
git commit -m "feat(mcp): usa autenticacao WTA das configuracoes" -m "Permite autenticar chamadas HTTP com as credenciais salvas e mascara segredos nas evidencias." -m "Co-authored-by: Copilot <223556219+Copilot@users.noreply.github.com>"
```
