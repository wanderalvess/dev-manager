import { describe, it, expect } from 'vitest';
import type { AutomationStep, AutomationStepType, PortStatus, ServiceStatus } from '../../../shared/types';
import {
  appendCapped,
  filterTracked,
  formatActiveSteps,
  getLaunchModeLabel,
  getStepActions,
  resolveStepStates,
  runBlockedReason,
  serviceStateLabel
} from './environmentStepDisplay';

const makeStep = (id: string, type: AutomationStepType, fields: Partial<AutomationStep> = {}): AutomationStep => ({
  id,
  name: id,
  type,
  enabled: true,
  ...fields
});

const idle = { isRunningProfile: false, currentRunningStepId: null, services: [], processes: [], ports: [] };
const port = (n: number, inUse: boolean): PortStatus => ({ port: n, label: '', inUse });
const service = (state: ServiceStatus['state']): ServiceStatus => ({ name: 'srv', displayName: 'srv', state });
const statuses = (...args: Parameters<typeof resolveStepStates>) => resolveStepStates(...args).map((s) => s.status);

describe('getLaunchModeLabel', () => {
  it('diferencia o modo padrão por tipo', () => {
    expect(getLaunchModeLabel('karaf', 'wt')).toBe('WT Abas');
    expect(getLaunchModeLabel('command', 'cmd')).toBe('CMD');
    expect(getLaunchModeLabel('karaf', 'x')).toBe('Console');
    expect(getLaunchModeLabel('command', 'x')).toBe('Background');
  });
});

describe('resolveStepStates', () => {
  it('com uma etapa desligada no meio, marca a etapa que está rodando de verdade', () => {
    const steps = [makeStep('a', 'command'), makeStep('b', 'command', { enabled: false }), makeStep('c', 'command'), makeStep('d', 'command')];
    expect(statuses(steps, { ...idle, isRunningProfile: true, currentRunningStepId: 'c' })).toEqual(['done', 'off', 'current', 'pending']);
  });

  it('parado, só conclui o que está mesmo no ar', () => {
    const steps = [makeStep('a', 'command', { port: 8080 }), makeStep('b', 'command', { port: 3000 }), makeStep('c', 'ide')];
    expect(statuses(steps, { ...idle, ports: [port(8080, true), port(3000, false)] })).toEqual(['done', 'pending', 'pending']);
  });

  it('Karaf sem porta própria usa a porta de debug padrão', () => {
    expect(statuses([makeStep('k', 'karaf')], { ...idle, karafDebugPort: 5006, ports: [port(5006, true)] })).toEqual(['done']);
  });

  it('Liberar porta só conclui com a porta livre, e porta não lida não conta', () => {
    const steps = [makeStep('p', 'kill-port', { port: 8080 })];
    expect(statuses(steps, { ...idle, ports: [port(8080, true)] })).toEqual(['pending']);
    expect(statuses(steps, { ...idle, ports: [port(8080, false)] })).toEqual(['done']);
    expect(statuses(steps, idle)).toEqual(['pending']);
  });

  it('serviço e processo seguem o estado pedido pela etapa', () => {
    const start = [makeStep('s', 'service-start', { targetName: 'srv' })];
    const stop = [makeStep('s', 'service-stop', { targetName: 'srv' })];
    expect(statuses(start, { ...idle, services: [service('RUNNING')] })).toEqual(['done']);
    expect(statuses(stop, { ...idle, services: [service('RUNNING')] })).toEqual(['pending']);
    expect(statuses(stop, { ...idle, services: [service('NOT_INSTALLED')] })).toEqual(['done']);
    expect(statuses(start, idle)).toEqual(['pending']);
    const kill = [makeStep('x', 'kill-process', { targetName: 'node.exe' })];
    expect(statuses(kill, { ...idle, processes: [{ name: 'node.exe', displayName: '', isRunning: false }] })).toEqual(['done']);
    expect(statuses(kill, idle)).toEqual(['pending']);
  });
});

describe('getStepActions', () => {
  it('só oferece o que faz efeito em cada tipo', () => {
    expect(getStepActions(makeStep('a', 'ide'))).toEqual({ run: 'Abrir' });
    expect(getStepActions(makeStep('a', 'browser'))).toEqual({ run: 'Abrir' });
    expect(getStepActions(makeStep('a', 'db-query'))).toEqual({ run: 'Executar SQL' });
    expect(getStepActions(makeStep('a', 'kill-port', { port: 80 }))).toEqual({ run: 'Liberar porta' });
    expect(getStepActions(makeStep('a', 'kill-process'))).toEqual({ stop: 'Encerrar' });
    expect(getStepActions(makeStep('a', 'service-start'))).toEqual({ service: true });
    expect(getStepActions(makeStep('a', 'karaf'))).toEqual({ run: 'Subir', stop: 'Parar', restart: true });
  });

  it('comando só pode ser parado com porta ou docker start', () => {
    expect(getStepActions(makeStep('a', 'command', { command: 'npm run dev' }))).toEqual({ run: 'Subir' });
    expect(getStepActions(makeStep('a', 'command', { port: 3000 })).stop).toBe('Parar');
    expect(getStepActions(makeStep('a', 'command', { command: 'docker start banco' })).restart).toBe(true);
  });
});

describe('textos das etapas', () => {
  it('conta ativas com singular e plural', () => {
    const on = makeStep('a', 'command');
    const off = makeStep('b', 'command', { enabled: false });
    expect(formatActiveSteps([on, off])).toBe('1 de 2 etapas ativas');
    expect(formatActiveSteps([off])).toBe('0 de 1 etapa ativa');
    expect(formatActiveSteps([])).toBe('nenhuma etapa');
    expect(runBlockedReason([on, off])).toBeNull();
    expect(runBlockedReason([off])).toContain('Nenhuma etapa ativa');
    expect(runBlockedReason(undefined)).toContain('não tem etapas');
  });

  it('serviço sem leitura aparece como desconhecido, não como parado', () => {
    expect(serviceStateLabel(undefined)).toBe('Estado desconhecido');
    expect(serviceStateLabel(service('STOPPED'))).toBe('Parado');
  });
});

describe('filterTracked', () => {
  it('deixa de fora o que veio só das etapas e o que foi desligado', () => {
    const items = [{ name: 'Spooler' }, { name: 'Oracle' }, { name: 'Off' }];
    expect(filterTracked(items, [{ name: 'spooler', enabled: true }, { name: 'Off', enabled: false }])).toEqual([{ name: 'Spooler' }]);
    expect(filterTracked(items)).toEqual([]);
  });
});

describe('appendCapped', () => {
  it('descarta as entradas mais antigas acima do limite', () => {
    expect(appendCapped([1, 2, 3], 4, 3)).toEqual([2, 3, 4]);
    expect(appendCapped([1], 2)).toEqual([1, 2]);
  });
});
