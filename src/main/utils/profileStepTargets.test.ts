import { describe, expect, it } from 'vitest';
import type { AutomationProfile, AutomationStep } from '../../shared/types';
import { activeProfileSteps, isStoppableStep, parseTasklistPids, withStepProcesses, withStepServices } from './profileStepTargets';

const step = (fields: Partial<AutomationStep>): AutomationStep => ({ id: 's', name: 'Etapa', type: 'command', enabled: true, ...fields });
const profile = (id: string, steps: AutomationStep[]) => ({ id, name: id, steps }) as AutomationProfile;

describe('activeProfileSteps', () => {
  it('usa o perfil ativo e cai no primeiro quando ele não existe mais', () => {
    const a = profile('a', [step({ id: '1' })]);
    const b = profile('b', [step({ id: '2' })]);
    expect(activeProfileSteps({ automationProfiles: [a, b], activeProfileId: 'b' })[0].id).toBe('2');
    expect(activeProfileSteps({ automationProfiles: [a, b], activeProfileId: 'x' })[0].id).toBe('1');
    expect(activeProfileSteps({})).toEqual([]);
  });
});

describe('withStepServices / withStepProcesses', () => {
  const tracked = [
    { name: 'Spooler', displayName: 'Impressão', enabled: true },
    { name: 'Desligado', displayName: 'Desligado', enabled: false }
  ];

  it('soma os alvos das etapas sem repetir os monitorados', () => {
    const steps = [
      step({ type: 'service-stop', targetName: 'spooler' }),
      step({ type: 'service-start', targetName: 'OracleServiceXE' }),
      step({ type: 'service-start', targetName: '', name: 'MeuServico' }),
      step({ type: 'kill-process', targetName: 'node.exe' })
    ];
    expect(withStepServices(tracked, steps).map((s) => s.name)).toEqual(['Spooler', 'OracleServiceXE', 'MeuServico']);
    expect(withStepProcesses([], steps).map((p) => p.name)).toEqual(['node.exe']);
  });

  it('serviço desligado na lista, mas usado numa etapa, volta a ser consultado', () => {
    expect(withStepServices(tracked, [step({ type: 'service-start', targetName: 'Desligado' })]).map((s) => s.name)).toEqual(['Spooler', 'Desligado']);
  });
});

describe('isStoppableStep', () => {
  it('só o que deixa algo rodando pode ser parado', () => {
    expect(isStoppableStep(step({ type: 'ide' }))).toBe(false);
    expect(isStoppableStep(step({ type: 'browser' }))).toBe(false);
    expect(isStoppableStep(step({ type: 'db-query' }))).toBe(false);
    expect(isStoppableStep(step({ command: 'npm run dev' }))).toBe(false);
    expect(isStoppableStep(step({ command: 'npm run dev', port: 3000 }))).toBe(true);
    expect(isStoppableStep(step({ command: 'docker start banco' }))).toBe(true);
    expect(isStoppableStep(step({ type: 'karaf' }))).toBe(true);
  });
});

describe('parseTasklistPids', () => {
  it('agrupa os PIDs do mesmo executável', () => {
    const out = '"node.exe","120","Console","1","10 K"\r\n"Node.exe","340","Console","1","10 K"\r\nlixo\r\n';
    expect(parseTasklistPids(out).get('node.exe')).toEqual(['120', '340']);
  });
});
