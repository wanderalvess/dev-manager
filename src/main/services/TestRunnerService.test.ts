import { describe, it, expect, vi, beforeEach } from 'vitest';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { TestRunnerService } from './TestRunnerService';
import { ConfigService } from './ConfigService';
import { TestRunnerConfig, AppSettings } from '../../shared/types';

vi.mock('./ConfigService');

describe('TestRunnerService', () => {
  let configService: ConfigService;
  let service: TestRunnerService;
  let mockSettings: any;

  beforeEach(() => {
    mockSettings = {
      projectsPath: 'C:\\Projetos',
      karafPath: 'C:\\Karaf',
      testRunners: [],
      testExecutionHistory: []
    };

    configService = new ConfigService();
    vi.mocked(configService.getSettings).mockImplementation(() => mockSettings as AppSettings);
    vi.mocked(configService.saveSettings).mockImplementation((updates) => {
      mockSettings = { ...mockSettings, ...updates };
      return mockSettings as AppSettings;
    });

    service = new TestRunnerService(configService);
  });

  describe('substituteVariables', () => {
    it('interpola {PROJECTS_PATH} e {KARAF_PATH} adequadamente', () => {
      const text = '{PROJECTS_PATH}/meu-servico; {KARAF_PATH}/bin';
      const result = service.substituteVariables(text);
      expect(result).toBe('C:\\Projetos/meu-servico; C:\\Karaf/bin');
    });

    it('interpola {DATE} e {TIMESTAMP}', () => {
      const text = 'test-{DATE}';
      const result = service.substituteVariables(text);
      expect(result).not.toContain('{DATE}');
      expect(result.length).toBeGreaterThan('test-'.length);
    });
  });

  describe('getRunners & saveRunner & deleteRunner', () => {
    it('lista vazia fica vazia: não semeia exemplos nem os grava junto com o primeiro runner', () => {
      expect(service.getRunners()).toEqual([]);
      const saved = service.saveRunner({ name: 'Único', type: 'maven' });
      expect(service.getRunners()).toEqual([saved]);
      service.deleteRunner(saved.id);
      expect(service.getRunners()).toEqual([]);
    });

    it('salva novo runner e persiste no configService', () => {
      const newRunner: Partial<TestRunnerConfig> = {
        name: 'Suíte de Faturamento',
        type: 'maven',
        workingDir: '{PROJECTS_PATH}/faturamento',
        commandArgs: 'test -Dtest=FaturamentoTest'
      };

      const saved = service.saveRunner(newRunner);
      expect(saved.id).toBeDefined();
      expect(saved.name).toBe('Suíte de Faturamento');

      const current = service.getRunners();
      expect(current.some((r) => r.id === saved.id)).toBe(true);
    });

    it('atualiza runner existente', () => {
      const saved = service.saveRunner({
        name: 'E2E Playwright',
        type: 'playwright'
      });

      const updated = service.saveRunner({
        id: saved.id,
        name: 'E2E Playwright Atualizado',
        type: 'playwright'
      });

      expect(updated.name).toBe('E2E Playwright Atualizado');
      const current = service.getRunners();
      expect(current.find((r) => r.id === saved.id)?.name).toBe('E2E Playwright Atualizado');
    });

    it('salva runner custom com customCommand', () => {
      const saved = service.saveRunner({
        name: 'Pytest Suite',
        type: 'custom',
        customCommand: 'pytest',
        commandArgs: '-v --tb=short'
      });

      expect(saved.customCommand).toBe('pytest');
      const current = service.getRunners();
      expect(current.find((r) => r.id === saved.id)?.customCommand).toBe('pytest');
    });

    it('remove runner existente pelo id', () => {
      const saved = service.saveRunner({
        name: 'Runner a remover',
        type: 'custom'
      });

      service.deleteRunner(saved.id);
      const current = service.getRunners();
      expect(current.some((r) => r.id === saved.id)).toBe(false);
    });
  });

  describe('diretório de trabalho na execução', () => {
    const runnerIn = (workingDir: string): TestRunnerConfig => ({
      id: 'r-dir',
      name: 'Runner de diretório',
      type: 'custom',
      customCommand: 'node',
      commandArgs: '--version',
      workingDir
    });

    it('recusa pasta inexistente sem anunciar a pasta do app no log', async () => {
      const chunks: string[] = [];
      const result = await service.executeRunner(runnerIn('C:\\nao-existe-mesmo-123'), (c) => chunks.push(c));
      expect(result.status).toBe('failed');
      expect(chunks.join('')).toContain('Diretório de trabalho não encontrado');
      expect(chunks.join('')).not.toContain('DISPARANDO');
    });

    it('recusa a segunda execução da mesma origem e a interrupção não cruza com o TAUT', async () => {
      const script = `node -e "setTimeout(()=>{},8000)"`;
      const long = (id: string): TestRunnerConfig => ({ id, name: id, type: 'custom', workingDir: process.cwd(), customCommand: script });
      const runner = service.executeRunner(long('A'));
      await expect(service.executeRunner(long('B'))).rejects.toThrow(/Já existe uma execução em andamento: "A"/);
      const taut = service.executeRunner(long('T'), () => {}, 'taut');
      expect(service.abortExecution('taut')).toBe(true);
      expect((await taut).status).toBe('aborted');
      expect(service.abortExecution()).toBe(true);
      expect((await runner).status).toBe('aborted');
      expect(service.abortExecution()).toBe(false);
    }, 30000);

    it('interromper termina a execução mesmo quando um neto fora da árvore segura a saída', async () => {
      const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'hub-runner-'));
      const GRANDCHILD_MS = 12000;
      fs.writeFileSync(
        path.join(dir, 'pai.cjs'),
        `require('child_process').spawn(process.execPath, ['-e', 'setTimeout(() => {}, ${GRANDCHILD_MS})'], { detached: true, stdio: 'inherit' }).unref(); console.log('neto no ar');`
      );
      const run = { chunks: '' };
      const started = Date.now();
      const execution = service.executeRunner(
        { id: 'n', name: 'n', type: 'custom', workingDir: dir, customCommand: 'node pai.cjs' },
        (chunk) => (run.chunks += chunk)
      );
      await vi.waitFor(() => expect(run.chunks).toContain('neto no ar'), { timeout: 8000 });
      expect(service.abortExecution()).toBe(true);
      expect((await execution).status).toBe('aborted');
      expect(Date.now() - started).toBeLessThan(GRANDCHILD_MS);
    }, 20000);

    it('aceita runner que aponta de propósito para a pasta do app', async () => {
      const chunks: string[] = [];
      await service.executeRunner(runnerIn(process.cwd()), (c) => chunks.push(c));
      expect(chunks.join('')).not.toContain('Diretório de trabalho não encontrado');
      expect(chunks.join('')).toContain('DISPARANDO');
    }, 20000);
  });

  describe('history management', () => {
    it('retorna histórico salvo e permite limpar', () => {
      mockSettings.testExecutionHistory = [
        {
          id: 'exec-1',
          runnerId: 'r-1',
          runnerName: 'Maven',
          type: 'maven',
          status: 'passed',
          exitCode: 0,
          totalTests: 10,
          passedCount: 10,
          failedCount: 0,
          skippedCount: 0,
          durationMs: 5000,
          output: 'OK',
          executedAt: new Date().toISOString()
        }
      ];

      expect(service.getHistory().length).toBe(1);
      service.clearHistory();
      expect(service.getHistory().length).toBe(0);
    });
  });
});
