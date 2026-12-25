import fs from 'fs';
import http from 'http';
import os from 'os';
import path from 'path';
import type { AddressInfo } from 'net';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { RoutineLaunchOutcome } from '../../../shared/winthorStartLog';
import { WATCH_STARTUP_MS } from './routineWindowWatcher';
import { isWinthorStartRunning, openViaWinthorStart } from './winthorStartClient';

const at = '05/02/2026 13:55:33| ';
const REQUEST = `${at}Solicitação de abertura da rotina [ 316 ]\r\n`;
const timing = { timeoutMs: 1500, pollMs: 20, logGraceMs: 80, windowMs: 500 };
const longTiming = { ...timing, timeoutMs: WATCH_STARTUP_MS + 2000 };

describe('winthorStartClient', () => {
  let dir: string;
  let logFile: string;
  let server: http.Server | undefined;
  beforeEach(() => {
    dir = fs.mkdtempSync(path.join(os.tmpdir(), 'wstart-'));
    logFile = path.join(dir, 'WStart.log');
  });
  afterEach(async () => {
    vi.restoreAllMocks();
    server?.closeAllConnections();
    await new Promise<void>((resolve) => (server ? server.close(() => resolve()) : resolve()));
    server = undefined;
    fs.rmSync(dir, { recursive: true, force: true });
  });

  const listen = async (handler: http.RequestListener) => {
    server = http.createServer(handler);
    await new Promise<void>((resolve) => server!.listen(0, 'localhost', resolve));
    return (server.address() as AddressInfo).port;
  };
  const log = (text: string) => fs.appendFileSync(logFile, text, 'latin1');
  const watchWindow = vi.fn(async (): Promise<RoutineLaunchOutcome | undefined> => ({ kind: 'opened', detail: 'Tela' }));
  const open = (port: number, payload = { p: 'segredo-banco', t: 'segredo-token' }, times = timing) =>
    openViaWinthorStart({ routineCode: '316', port, payload, origin: 'http://localhost', logFile, timing: times, watchWindow });

  it.each([
    [{ kind: 'notice', detail: 'Atenção' }, { success: true, message: expect.stringContaining('Atenção') }],
    [{ kind: 'closed', detail: '' }, { success: false, error: 'WINTHOR_START_NOT_OPENED' }],
    [{ kind: 'missing-file', detail: 'x', objects: ['A.dll'] }, { success: false, message: expect.stringContaining('A.dll') }],
    [undefined, { success: true, outcome: { kind: 'loaded' }, message: expect.stringContaining('não confirmou') }]
  ] as [RoutineLaunchOutcome | undefined, object][])('carregada no log, a janela decide: %o', async (seen, expected) => {
    watchWindow.mockResolvedValueOnce(seen);
    const port = await listen((_req, res) => {
      log(`${REQUEST}${at}Rotina foi carregada\r\n`);
      res.end('{}');
    });
    expect(await open(port, undefined, longTiming)).toMatchObject(expected);
  });

  it('só diz que abriu depois do log e da janela, e ignora o que já estava no log', async () => {
    log(`${REQUEST}${at}Access violation\r\n`);
    const port = await listen((_req, res) => {
      log(REQUEST);
      res.end('{}');
      setTimeout(() => log(`${at}Rotina foi carregada\r\n`), 150);
    });
    expect(await open(port, undefined, longTiming)).toMatchObject({ success: true, outcome: { kind: 'opened' } });
  });

  it('pedido aceito e rotina que não abriu é falha', async () => {
    const port = await listen((_req, res) => {
      log(`${REQUEST}${at}O diretório de rede é inválido! []\r\n`);
      res.end('{}');
    });
    expect(await open(port)).toMatchObject({ success: false, error: 'WINTHOR_START_NOT_OPENED', outcome: { kind: 'network-dir' } });
  });

  it('sem log, diz só que o pedido foi enviado', async () => {
    const port = await listen((_req, res) => res.end('{}'));
    const result = await open(port);
    expect(result.success).toBe(true);
    expect(result.outcome).toBeUndefined();
    expect(result.message).toContain('não confirmou');
  });

  it('recusa do serviço, sem resposta a tempo e serviço fora do ar', async () => {
    let port = await listen((_req, res) => res.end('{"status":"ERRO","msg":"sem permissão"}'));
    expect(await open(port)).toMatchObject({ error: 'WINTHOR_START_ERROR' });
    server!.close();
    let calls = 0;
    port = await listen(() => void calls++);
    expect(await open(port)).toMatchObject({ error: 'WINTHOR_START_TIMEOUT' });
    expect(calls).toBe(1);
    server!.closeAllConnections();
    await new Promise<void>((resolve) => server!.close(() => resolve()));
    server = undefined;
    expect(await open(port)).toMatchObject({ winthorStartOffline: true });
  });

  it('token e senha não aparecem em log nem no resultado', async () => {
    const spies = (['log', 'info', 'warn', 'error'] as const).map((m) => vi.spyOn(console, m).mockImplementation(() => undefined));
    const port = await listen((_req, res) => res.end('{}'));
    const result = await open(port);
    expect(JSON.stringify([result, spies.map((s) => s.mock.calls)])).not.toContain('segredo');
  });

  it('GetVersao diz se está no ar', async () => {
    const port = await listen((req, res) => res.writeHead(req.url?.endsWith('/GetVersao') ? 200 : 500).end());
    expect(await isWinthorStartRunning(port)).toBe(true);
    server!.closeAllConnections();
    await new Promise<void>((resolve) => server!.close(() => resolve()));
    server = undefined;
    expect(await isWinthorStartRunning(port)).toBe(false);
  });
});
