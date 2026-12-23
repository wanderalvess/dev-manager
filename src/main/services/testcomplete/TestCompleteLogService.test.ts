import fs from 'fs';
import os from 'os';
import path from 'path';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { readTestCompleteLog } from './testCompleteLogReader';
import { findLogProblem, TestCompleteLogService } from './TestCompleteLogService';
import { fakeTestCompleteLog } from './testing/fakeTestCompleteLog';

let dir: string;
beforeAll(() => {
  dir = fs.mkdtempSync(path.join(os.tmpdir(), 'tc-service-'));
});
afterAll(() => fs.rmSync(dir, { recursive: true, force: true }));

const save = (name: string, startTime: number) => {
  const file = path.join(dir, name);
  fs.writeFileSync(file, fakeTestCompleteLog([{ path: ['Venda'], name: 'C1', status: 0 }], { startTime }));
  return file;
};

describe('TestCompleteLogService', () => {
  it('troca a pasta pelos .mht que estão nela, sem repetir', async () => {
    const file = save('b10.mht', 1);
    const other = save('b9.MHT', 1);
    fs.writeFileSync(path.join(dir, 'notas.txt'), '');
    fs.mkdirSync(path.join(dir, 'vazia'));
    const service = new TestCompleteLogService();
    expect(await service.expandPaths([dir, file])).toEqual([other, file]);
    expect(await service.expandPaths([path.join(dir, 'vazia')])).toEqual([]);
  });

  it('resume o log para a lista e devolve o motivo quando não consegue ler', async () => {
    const service = new TestCompleteLogService();
    expect(await service.inspect(save('ok.mht', 1765000000000))).toMatchObject({
      fileName: 'ok.mht', problem: null, log: { suite: 'SUITE_VENDAS', startedAt: 1765000000000, scenarios: 1 }
    });
    expect(await service.inspect(path.join(dir, 'notas.txt'))).toMatchObject({ log: null, problem: expect.stringContaining('.mht') });
  });

  it('não consulta o disco para caminho de rede', async () => {
    const stat = vi.spyOn(fs.promises, 'stat');
    const service = new TestCompleteLogService();
    const remote = '\\\\servidor\\logs\\a.mht';
    expect((await service.inspect(remote)).problem).toContain('pasta de rede');
    await service.expandPaths([remote]);
    expect(stat).not.toHaveBeenCalled();
    stat.mockRestore();
  });

  it('analisa em ordem de data sem ler de novo o que a lista já leu, e relê o arquivo alterado', async () => {
    const readLog = vi.fn(readTestCompleteLog);
    const service = new TestCompleteLogService(readLog);
    const newer = save('novo.mht', 2000);
    const older = save('antigo.mht', 1000);
    await service.inspect(newer);
    await service.inspect(older);
    const { runs, logs } = await service.analyze([newer, older]);
    expect(runs.map((run) => run.fileName)).toEqual(['antigo.mht', 'novo.mht']);
    expect(logs).toEqual([older, newer].map((filePath) => ({ filePath, sizeBytes: fs.statSync(filePath).size, problem: null })));
    expect(readLog).toHaveBeenCalledTimes(2);
    save('antigo.mht', 123456789);
    fs.utimesSync(older, new Date(), new Date(Date.now() + 5000));
    await service.analyze([older]);
    expect(readLog).toHaveBeenCalledTimes(3);
  });

  it('espaça os avisos de progresso, para a tela acompanhar a leitura', async () => {
    vi.useFakeTimers();
    try {
      const service = new TestCompleteLogService(async (_, options) => {
        for (let block = 1; block <= 100; block++) {
          options?.onProgress?.(block, 100);
          vi.advanceTimersByTime(10);
        }
        throw new Error('fim');
      });
      const seen: number[] = [];
      await service.inspect('C:\\logs\\a.mht', (progress) => seen.push(progress.readBytes));
      expect(seen).toEqual([1, 16, 31, 46, 61, 76, 91]);
    } finally {
      vi.useRealTimers();
    }
  });

  it('diz por que o log de um resultado guardado não abre mais', async () => {
    const file = save('guardado.mht', 1000);
    const { size } = fs.statSync(file);
    expect(await findLogProblem(file, size)).toBeNull();
    fs.appendFileSync(file, 'outro conteúdo');
    expect(await findLogProblem(file, size)).toContain('não é mais o desta análise');
    fs.rmSync(file);
    expect(await findLogProblem(file, size)).toContain('não foi encontrado');
    expect(await findLogProblem('\\\\servidor\\logs\\a.mht', size)).toContain('pasta de rede');
  });

  it('diz qual arquivo impediu a análise', async () => {
    const service = new TestCompleteLogService();
    await expect(service.analyze([path.join(dir, 'sumiu.mht')])).rejects.toThrow(/^sumiu\.mht: O arquivo não foi encontrado/);
    await expect(service.analyze([])).rejects.toThrow('Escolha ao menos um log');
  });
});
