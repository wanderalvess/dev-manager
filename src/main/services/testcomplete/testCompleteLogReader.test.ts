import fs from 'fs';
import os from 'os';
import path from 'path';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { MhtTextReader } from './mhtTextReader';
import { readTestCompleteLog } from './testCompleteLogReader';
import { divergence, fakeTestCompleteLog, screenError } from './testing/fakeTestCompleteLog';
import type { FakeLogOptions, FakeScenario } from './testing/fakeTestCompleteLog';

let dir: string;
beforeAll(() => {
  dir = fs.mkdtempSync(path.join(os.tmpdir(), 'tc-log-'));
});
afterAll(() => fs.rmSync(dir, { recursive: true, force: true }));

const save = (name: string, content: string | Buffer) => {
  const file = path.join(dir, name);
  fs.writeFileSync(file, content);
  return file;
};
const SCENARIOS: FakeScenario[] = [
  { path: ['Venda', 'NFC-e'], name: 'Cenário 1 · Promoção', status: 0 },
  { path: ['Venda', 'NFC-e'], name: 'Cenário 2', status: 2, items: [divergence('VLDESCONTO', '10,00', 'não gravado = vazio')] },
  { path: ['Devolução'], name: 'Cenário 3', status: 2, items: [{ Type: 'Message', Message: 'ok' }, screenError('Objeto não encontrado')] }
];
const read = (scenarios: FakeScenario[], options?: FakeLogOptions, name = 'log.mht') =>
  readTestCompleteLog(save(name, fakeTestCompleteLog(scenarios, options)));

describe('readTestCompleteLog', () => {
  it.each(['7bit', 'base64', 'quoted-printable'] as const)('lê o log em %s, com acentos', async (encoding) => {
    const run = await read(SCENARIOS, { encoding }, `${encoding}.mht`);
    expect(run).toMatchObject({
      fileName: `${encoding}.mht`,
      suite: 'SUITE_VENDAS',
      machine: 'QA-AUTO-01',
      user: 'qa.exemplo',
      startedAt: 1765000000000,
      durationMinutes: 90,
      errorMessages: 7,
      scenariosWithoutDetail: 0
    });
    expect(run.scenarios.map((s) => [s.areas, s.name, s.status, s.errors.length])).toEqual([
      [['Venda', 'NFC-e'], 'Cenário 1 · Promoção', 'passed', 0],
      [['Venda', 'NFC-e'], 'Cenário 2', 'failed', 1],
      [['Devolução'], 'Cenário 3', 'failed', 1]
    ]);
    expect(run.scenarios[1].errors[0]).toMatchObject({ field: 'VLDESCONTO', expected: '10,00', actual: 'não gravado = vazio' });
  });

  it('aceita quebra de linha só com LF e ignora imagens e scripts do visualizador', async () => {
    const extraParts = [
      { location: 'http://localhost/tela.png', type: 'image/png', encoding: 'base64', body: '--AAAA\n'.repeat(500) },
      { location: 'http://localhost/viewer.js', type: 'application/javascript', body: 'function a(b, c) { return b; }' }
    ];
    const run = await read(SCENARIOS, { eol: '\n', extraParts }, 'lf.mht');
    expect(run.scenarios).toHaveLength(3);
  });

  it('informa o andamento até o fim do arquivo', async () => {
    const file = save('progresso.mht', fakeTestCompleteLog(SCENARIOS));
    const onProgress = vi.fn();
    await readTestCompleteLog(file, { onProgress });
    const size = fs.statSync(file).size;
    expect(onProgress).toHaveBeenLastCalledWith(size, size);
  });

  it('não altera o arquivo', async () => {
    const file = save('intacto.mht', fakeTestCompleteLog(SCENARIOS));
    const before = fs.readFileSync(file);
    await readTestCompleteLog(file);
    expect(fs.readFileSync(file).equals(before)).toBe(true);
  });

  it('conta os cenários cujo detalhe não veio, em vez de tratá-los como sem erro', async () => {
    const run = await read([SCENARIOS[0], { path: ['Venda'], name: 'Sem detalhe', status: 2, omitDetail: true }], {}, 'falta.mht');
    expect(run.scenariosWithoutDetail).toBe(1);
  });

  it('explica cada arquivo que não dá para ler', async () => {
    const whole = fakeTestCompleteLog(SCENARIOS);
    const cut = whole.slice(0, whole.indexOf('_json_loaded') + 60);
    const web = fakeTestCompleteLog([]).replaceAll('_root.js', 'pagina.js');
    await expect(readTestCompleteLog(save('cortado.mht', cut))).rejects.toMatchObject({ problem: 'incomplete' });
    await expect(readTestCompleteLog(save('pagina.mht', web))).rejects.toMatchObject({ problem: 'not-a-log' });
    await expect(readTestCompleteLog(save('foto.mht', Buffer.alloc(3 * 1024 * 1024, 1)))).rejects.toMatchObject({ problem: 'not-a-log' });
    await expect(readTestCompleteLog(save('vazio.mht', ''))).rejects.toMatchObject({ problem: 'not-a-log' });
    await expect(readTestCompleteLog(save('log.zip', 'PK'))).rejects.toMatchObject({ problem: 'extension' });
    await expect(readTestCompleteLog(path.join(dir, 'sumiu.mht'))).rejects.toMatchObject({ problem: 'missing' });
    await expect(readTestCompleteLog('\\\\servidor\\logs\\a.mht')).rejects.toMatchObject({ problem: 'path' });
  });
});

describe('MhtTextReader', () => {
  it('dá o mesmo resultado em qualquer tamanho de pedaço', () => {
    const file = Buffer.from(fakeTestCompleteLog(SCENARIOS, { encoding: 'base64' }));
    const readBy = (size: number) => {
      const reader = new MhtTextReader((location) => location);
      for (let i = 0; i < file.length; i += size) reader.push(file.subarray(i, i + size));
      const { parts, ranges, closed } = reader.finish();
      return { closed, ranges, parts: [...parts].map(([name, p]) => [name, Buffer.concat(p.chunks).toString()]) };
    };
    const whole = readBy(file.length);
    expect(whole.closed).toBe(true);
    expect(whole.parts).toHaveLength(4);
    expect(whole.ranges.map((range) => [range.location, file.toString('utf-8', range.start, range.end)])).toEqual(whole.parts);
    for (const size of [1, 7, 64, 1500]) expect(readBy(size)).toEqual(whole);
  });

  it('lê partes dentro de um multipart interno', () => {
    const lines = [
      'Content-Type: multipart/related; boundary=fora', '', '--fora', 'Content-Type: multipart/alternative; boundary="dentro"', '',
      '--dentro', 'Content-Location: a.js', '', 'A', '--dentro--', '--fora', 'Content-Location: b.js', '', 'B', '--fora--'
    ];
    const reader = new MhtTextReader((location) => location);
    reader.push(Buffer.from(lines.join('\r\n')));
    const { parts, ranges, closed } = reader.finish();
    expect(closed).toBe(true);
    expect(ranges.map(({ location }) => location)).toEqual(['a.js', 'b.js']);
    expect([...parts].map(([name, p]) => [name, Buffer.concat(p.chunks).toString().trim()])).toEqual([['a.js', 'A'], ['b.js', 'B']]);
  });
});
