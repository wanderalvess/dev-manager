import fs from 'fs';
import os from 'os';
import path from 'path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { TestCompleteExportRequest } from '../../../shared/testCompleteExport';
import type { TestCompleteRun } from '../../../shared/testCompleteTypes';
import { TestCompleteExportService } from './TestCompleteExportService';

const run: TestCompleteRun = {
  fileName: 'a.mht', suite: 'SUITE_VENDAS', machine: 'QA-AUTO-01', user: 'qa.exemplo', testCompleteVersion: '15', startedAt: 1765000000000,
  durationMinutes: 60, errorMessages: 1, scenariosWithoutDetail: 0, scenarios: [{ name: 'C1', areas: ['Venda'], status: 'passed', errors: [] }]
};

let dir: string;
beforeEach(() => {
  dir = fs.mkdtempSync(path.join(os.tmpdir(), 'tc-export-'));
});
afterEach(() => {
  vi.restoreAllMocks();
  fs.rmSync(dir, { recursive: true, force: true });
});
const request = (change: Partial<TestCompleteExportRequest> = {}): TestCompleteExportRequest => ({
  runs: [run], areaLevels: 3, formats: ['html', 'markdown', 'json'], directory: dir, overwrite: false, ...change
});

describe('TestCompleteExportService', () => {
  it('grava os formatos pedidos e só libera a abertura do que gravou', async () => {
    const service = new TestCompleteExportService();
    const { savedPaths } = await service.export(request({ formats: ['json', 'html'] }));
    expect(fs.readdirSync(dir).sort()).toEqual(['execucao_SUITE_VENDAS.html', 'execucao_SUITE_VENDAS.json']);
    expect(savedPaths.every((p) => service.wasSaved(p))).toBe(true);
    expect(service.wasSaved(path.join(dir, 'outro.exe'))).toBe(false);
  });

  it('se um arquivo já existe, não grava nenhum e diz quais são; com autorização, substitui', async () => {
    const service = new TestCompleteExportService();
    const old = path.join(dir, 'execucao_SUITE_VENDAS.md');
    fs.writeFileSync(old, 'antigo');
    expect(await service.export(request())).toEqual({ savedPaths: [], existingNames: ['execucao_SUITE_VENDAS.md'] });
    expect(fs.readdirSync(dir)).toEqual(['execucao_SUITE_VENDAS.md']);
    expect(fs.readFileSync(old, 'utf-8')).toBe('antigo');
    expect((await service.export(request({ overwrite: true }))).savedPaths).toHaveLength(3);
    expect(fs.readFileSync(old, 'utf-8')).toContain('# Execução: SUITE');
  });

  it('se a gravação falha, mantém o arquivo anterior, não deixa sobra e diz como resolver', async () => {
    const service = new TestCompleteExportService();
    const old = path.join(dir, 'execucao_SUITE_VENDAS.html');
    fs.writeFileSync(old, 'antigo');
    vi.spyOn(fs.promises, 'rename').mockRejectedValueOnce(Object.assign(new Error('x'), { code: 'EPERM' }));
    await expect(service.export(request({ formats: ['html'], overwrite: true }))).rejects.toThrow(/execucao_SUITE_VENDAS\.html\. Feche o arquivo/);
    expect(fs.readdirSync(dir)).toEqual(['execucao_SUITE_VENDAS.html']);
    expect(fs.readFileSync(old, 'utf-8')).toBe('antigo');
  });

  it('o nome da suíte não tira o arquivo da pasta escolhida', async () => {
    const service = new TestCompleteExportService();
    const { savedPaths } = await service.export(request({ runs: [{ ...run, suite: '..\\..\\x/y:z' }], formats: ['json'] }));
    expect(savedPaths).toEqual([path.join(dir, 'execucao_x_y_z.json')]);
  });

  it('recusa pasta de rede, pasta que não existe e pedido vazio', async () => {
    const service = new TestCompleteExportService();
    await expect(service.export(request({ directory: '\\\\servidor\\logs' }))).rejects.toThrow('pasta de rede');
    await expect(service.export(request({ directory: path.join(dir, 'sumiu') }))).rejects.toThrow('não foi encontrada');
    await expect(service.export(request({ formats: [] }))).rejects.toThrow('ao menos um formato');
    await expect(service.export(request({ runs: [] }))).rejects.toThrow('Não há resultado');
  });
});

describe('TestCompleteExportService: passo a passo', () => {
  const steps = { report: { title: 'Passo a passo', blocks: [{ kind: 'text' as const, text: 'abc' }] }, name: '..\\Cenário: 01', formats: ['markdown' as const, 'html' as const], directory: '', overwrite: false };

  it('grava dentro da pasta mesmo com nome de cenário perigoso e não sobrescreve sem pedir', async () => {
    const service = new TestCompleteExportService();
    const { savedPaths } = await service.exportSteps({ ...steps, directory: dir });
    expect(fs.readdirSync(dir).sort()).toEqual(['passo-a-passo_Cenário_01.html', 'passo-a-passo_Cenário_01.md']);
    expect(service.wasSaved(savedPaths[0])).toBe(true);
    await expect(service.exportSteps({ ...steps, directory: dir })).resolves.toMatchObject({ savedPaths: [] });
  });

  it('recusa sem conteúdo, sem formato e em pasta de rede', async () => {
    const service = new TestCompleteExportService();
    await expect(service.exportSteps({ ...steps, directory: dir, report: { title: 'x', blocks: [] } })).rejects.toThrow('Não há passo a passo');
    await expect(service.exportSteps({ ...steps, directory: dir, formats: [] })).rejects.toThrow('ao menos um formato');
    await expect(service.exportSteps({ ...steps, directory: '\\\\servidor\\pasta' })).rejects.toThrow('pasta de rede');
  });
});
