import fs from 'fs';
import http from 'http';
import os from 'os';
import path from 'path';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { fakeTestCompleteLog, type FakeLogOptions } from './testing/fakeTestCompleteLog';
import { TestCompleteLogViewer } from './TestCompleteLogViewer';

const PNG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0xff]);
const PAGE = '<html><meta charset="utf-8"><script src="aqds.js"></script></html>';
const VIEWER_PARTS: FakeLogOptions['extraParts'] = [
  { location: 'http://localhost/index.htm', type: 'text/html', body: Buffer.from(PAGE).toString('base64'), encoding: 'base64' },
  { location: 'http://localhost/aqds.js', type: 'application/octet-stream', body: 'var a = "http://localhost/log0.js", b = "http://localhost/sistema";' },
  { location: 'http://localhost/tela.png', type: 'image/png', body: PNG.toString('base64'), encoding: 'base64' },
  { location: 'http://localhost/detalhe.htm', type: 'text/html', body: '<p>Situa=C3=A7=C3=A3o</p>', encoding: 'quoted-printable' },
  { location: 'http://localhost/anexo.exe', type: 'application/x-msdownload', body: 'MZ' }
];

let dir: string;
const viewer = new TestCompleteLogViewer();
beforeAll(() => {
  dir = fs.mkdtempSync(path.join(os.tmpdir(), 'tc-viewer-'));
});
afterEach(() => viewer.close());
afterAll(() => fs.rmSync(dir, { recursive: true, force: true }));

const save = (name: string, options: FakeLogOptions = { extraParts: VIEWER_PARTS }) => {
  const file = path.join(dir, name);
  fs.writeFileSync(file, fakeTestCompleteLog([{ path: ['Venda'], name: 'C1', status: 0 }], options));
  return file;
};

/** Sem fetch: ele não deixa trocar o Host. */
const request = (address: string, options: http.RequestOptions = {}) =>
  new Promise<{ status: number; type: string; headers: http.IncomingHttpHeaders; body: Buffer }>((resolve, reject) => {
    http
      .request(address, options, (res) => {
        const chunks: Buffer[] = [];
        res.on('data', (chunk: Buffer) => chunks.push(chunk));
        res.on('end', () => resolve({ status: res.statusCode ?? 0, type: res.headers['content-type'] ?? '', headers: res.headers, body: Buffer.concat(chunks) }));
      })
      .on('error', reject)
      .end();
  });

describe('TestCompleteLogViewer', () => {
  it('serve a página do log e as partes com o tipo que o navegador aceita', async () => {
    const address = await viewer.open(save('log.mht'));
    expect(address).toMatch(/^http:\/\/127\.0\.0\.1:\d+\/[\w-]{24}\/index\.htm$/);
    const page = await request(address);
    expect(page).toMatchObject({ status: 200, type: 'text/html; charset=utf-8' });
    expect(page.body.toString()).toBe(PAGE);
    expect(await request(new URL('tela.png', address).href)).toMatchObject({ status: 200, type: 'image/png', body: PNG });
    expect(await request(new URL('Log0.js', address).href)).toMatchObject({ status: 200, type: 'text/javascript; charset=utf-8' });
    expect((await request(new URL('anexo.exe', address).href)).type).toBe('application/octet-stream');
    expect((await request(new URL('detalhe.htm', address).href)).body.toString().trim()).toBe('<p>Situação</p>');
    expect((await request(new URL('nao-existe.js', address).href)).status).toBe(404);
  });

  it('aponta para o Hub só os endereços que são partes do log', async () => {
    const address = await viewer.open(save('enderecos.mht'));
    const script = (await request(new URL('aqds.js', address).href)).body.toString().trim();
    expect(script).toBe(`var a = "${new URL('log0.js', address).href}", b = "http://localhost/sistema";`);
  });

  it('isola a página do log e não a deixa falar com outros endereços', async () => {
    const policy = String((await request(await viewer.open(save('politica.mht')))).headers['content-security-policy']);
    expect(policy).toContain('sandbox allow-scripts');
    expect(policy).not.toContain('allow-same-origin');
    expect(policy).toContain("default-src 'self'");
  });

  it('recusa outro Host, outra chave e outro método', async () => {
    const address = await viewer.open(save('acesso.mht'));
    expect((await request(address, { headers: { host: 'site.exemplo' } })).status).toBe(403);
    expect((await request(address, { method: 'POST' })).status).toBe(405);
    const { origin } = new URL(address);
    for (const other of ['/', '/index.htm', `/${'x'.repeat(24)}/index.htm`]) expect((await request(origin + other)).status).toBe(404);
  });

  it('reaproveita o endereço do mesmo log e avisa quando o arquivo muda', async () => {
    const file = save('muda.mht');
    const address = await viewer.open(file);
    expect(await viewer.open(file)).toBe(address);
    save('muda.mht', { extraParts: VIEWER_PARTS, suite: 'OUTRA_SUITE' });
    expect((await request(address)).status).toBe(410);
    const again = await viewer.open(file);
    expect(again).not.toBe(address);
    expect((await request(again)).status).toBe(200);
    fs.rmSync(file);
    expect((await request(again)).status).toBe(410);
  });

  it('explica quando não dá para abrir', async () => {
    await expect(viewer.open(path.join(dir, 'sumiu.mht'))).rejects.toThrow('não foi encontrado');
    await expect(viewer.open('\\\\servidor\\logs\\a.mht')).rejects.toThrow('pasta de rede');
    await expect(viewer.open(save('sem-pagina.mht', {}))).rejects.toThrow('não traz a página do log');
  });

  it('para de atender ao fechar e volta a abrir depois', async () => {
    const file = save('fecha.mht');
    const address = await viewer.open(file);
    await viewer.close();
    await expect(request(address)).rejects.toThrow();
    expect((await request(await viewer.open(file))).status).toBe(200);
  });

  it('não altera o arquivo', async () => {
    const file = save('intacto.mht');
    const before = { content: fs.readFileSync(file), mtimeMs: fs.statSync(file).mtimeMs };
    await request(await viewer.open(file));
    expect({ content: fs.readFileSync(file), mtimeMs: fs.statSync(file).mtimeMs }).toEqual(before);
  });
});
