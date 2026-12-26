import http from 'node:http';
import type { AddressInfo } from 'node:net';
import { afterEach, describe, expect, it } from 'vitest';
import { httpRequest } from './httpRequest';

describe('httpRequest: conexão que cai no meio da resposta', () => {
  let server: http.Server;
  afterEach(() => new Promise<void>((done) => server.close(() => done())));

  it('rejeita em vez de ficar esperando para sempre', async () => {
    server = http.createServer((_, res) => {
      res.writeHead(200, { 'content-length': '1000' });
      res.write('só um pedaço', () => setTimeout(() => res.socket?.destroy(), 30));
    });
    await new Promise<void>((done) => server.listen(0, '127.0.0.1', done));
    const url = `http://127.0.0.1:${(server.address() as AddressInfo).port}/`;
    const outcome = await Promise.race([
      httpRequest(url, { method: 'GET', headers: {}, timeout: 1000 }).then(
        () => 'resolveu',
        (err: Error) => `rejeitou: ${err.message}`
      ),
      new Promise<string>((done) => setTimeout(() => done('travou'), 4000))
    ]);
    expect(outcome).toMatch(/^rejeitou/);
  });
});
