import { describe, it, expect } from 'vitest';
import type { AutomationStep } from '../../../shared/types';
import {
  applyStepUpdate,
  createProfileEditorStep,
  describeStepSubtitle,
  isStepIncomplete,
  normalizeStepForSave,
} from './profileEditorSteps';

const makeStep = (overrides: Partial<AutomationStep> = {}): AutomationStep => ({
  id: 's1',
  name: 'Etapa',
  type: 'command',
  enabled: true,
  command: 'npm run dev',
  cwd: 'C:\\x',
  port: 3000,
  launchMode: 'wt',
  ...overrides
});

describe('profileEditorSteps', () => {
  it('cria etapas com nome e defaults por tipo', () => {
    const kill = createProfileEditorStep('kill-port');
    expect(kill.name).toBe('Liberar porta');
    expect(kill.port).toBe(8080);
    const db = createProfileEditorStep('db-query');
    expect(db.sql).toBe('');
    expect(db.dbConnectionId).toBe('');
    expect(createProfileEditorStep().launchMode).toBe('wt');
  });

  it('detecta etapa db-query incompleta', () => {
    expect(isStepIncomplete(makeStep({ type: 'db-query', dbConnectionId: 'a', sql: '  ' }))).toBe(true);
    expect(isStepIncomplete(makeStep({ type: 'db-query', dbConnectionId: 'a', sql: 'select 1' }))).toBe(false);
    expect(isStepIncomplete(makeStep())).toBe(false);
  });

  it('limpa campos incompatíveis ao trocar o tipo', () => {
    const updated = applyStepUpdate(makeStep(), { type: 'browser' });
    expect(updated.port).toBeUndefined();
    expect(updated.command).toBeUndefined();
    expect(updated.cwd).toBe('');
    expect(updated.waitForPort).toBe(false);
  });

  it('mantém campos quando o tipo não muda', () => {
    const updated = applyStepUpdate(makeStep(), { name: 'Outro' });
    expect(updated.command).toBe('npm run dev');
    expect(updated.name).toBe('Outro');
  });

  it('normaliza serviço usando o nome da etapa como alvo', () => {
    const out = normalizeStepForSave(makeStep({ type: 'service-start', name: ' Spooler ', targetName: ' ' }));
    expect(out.targetName).toBe('Spooler');
    expect(out.command).toBeUndefined();
    expect(out.port).toBeUndefined();
  });

  it('normaliza navegador preservando cwd', () => {
    const out = normalizeStepForSave(makeStep({ type: 'browser' }));
    expect(out.cwd).toBe('C:\\x');
    expect(out.command).toBeUndefined();
  });

  it('guarda a porta de debug da etapa Karaf e limpa a da IDE', () => {
    const karaf = normalizeStepForSave(makeStep({ type: 'karaf', port: 5050, waitForPort: true }));
    expect(karaf.port).toBe(5050);
    expect(karaf.waitForPort).toBe(true);
    expect(karaf.command).toBeUndefined();
    const ide = normalizeStepForSave(makeStep({ type: 'ide', waitForPort: true }));
    expect(ide.port).toBeUndefined();
    expect(ide.waitForPort).toBe(false);
  });

  it('descreve subtítulo com o nome do tipo e a porta global para karaf', () => {
    expect(describeStepSubtitle(makeStep({ type: 'karaf', port: undefined }), 5005)).toBe('Karaf • :5005');
    expect(describeStepSubtitle(makeStep({ port: 3000 }), 5005)).toBe('Comando • :3000');
    expect(describeStepSubtitle(makeStep({ type: 'kill-process', port: undefined, targetName: 'node.exe' }), 5005)).toBe(
      'Encerrar processo • node.exe'
    );
  });
});
