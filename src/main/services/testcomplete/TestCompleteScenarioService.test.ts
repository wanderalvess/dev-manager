import fs from 'fs';
import os from 'os';
import path from 'path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { EMPTY_TESTCOMPLETE_SETTINGS } from '../../../shared/testCompleteSettings';
import type { TestCompleteSettings } from '../../../shared/testCompleteSettings';
import { writeFakeProject } from './testing/fakeTestCompleteProject';
import { TestCompleteScenarioService } from './TestCompleteScenarioService';

let root: string;
let settings: TestCompleteSettings;
const service = new TestCompleteScenarioService();

beforeEach(() => {
  root = fs.mkdtempSync(path.join(os.tmpdir(), 'tc-servico-'));
  const projects = [
    { id: 'a', routine: 'Rotina A', folder: writeFakeProject(root) },
    { id: 'b', routine: 'Rotina B', folder: path.join(root, 'nao-existe') }
  ];
  settings = { ...EMPTY_TESTCOMPLETE_SETTINGS, projects };
});
afterEach(() => fs.rmSync(root, { recursive: true, force: true }));

describe('TestCompleteScenarioService', () => {
  it('lista cada pasta, e a que falha não derruba as outras', async () => {
    const [found, missing] = await service.list(settings);
    expect(found).toMatchObject({ id: 'a', routine: 'Rotina A', problem: null });
    expect(found.scenarios.map((s) => s.name)).toEqual(['Cenário 01', 'Cenário 02']);
    expect(missing).toMatchObject({ id: 'b', scenarios: [], problem: expect.stringContaining('A pasta não foi encontrada') });
  });

  it('abre o cenário com a rotina e as conexões, sem a senha', async () => {
    const [{ scenarios }] = await service.list(settings);
    const detail = await service.read(settings, 'a', scenarios[0].id);
    expect(detail.routine).toBe('Rotina A');
    expect(detail.result.steps.length).toBeGreaterThan(0);
    expect(detail.connections.map((c) => c.name)).toContain('servidor');
    expect(JSON.stringify(detail)).not.toContain('senha-falsa');
  });

  it('só abre o que está nas configurações', async () => {
    await expect(service.read(settings, 'x', 'qualquer')).rejects.toThrow('não está mais nas configurações');
    await expect(service.read(settings, 'a', 'qualquer')).rejects.toThrow('não está mais no plano de testes');
  });

  it('recusa pasta de rede sem tentar abri-la', async () => {
    const network = { ...settings, projects: [{ id: 'r', routine: 'R', folder: '\\\\servidor\\pasta' }] };
    expect((await service.list(network))[0].problem).toContain('pasta de rede');
  });
});
