import { describe, expect, it } from 'vitest';
import type { RoutineItem } from '../../../shared/types';
import type { RoutineLaunchOutcomeKind } from '../../../shared/winthorStartLog';
import { buildLaunchTrail, launchHelp, winthorStartInstallerUrl, type TrailInput } from './launchTrail';
import type { LaunchFeedback } from './routinesPageUtils';

const routine = { id: 'r', name: 'PCSIS316.PC' } as RoutineItem;
const input = (over: Partial<TrailInput> = {}): TrailInput => ({
  fileName: 'PCSIS316.PC',
  karaf: { online: true, wtaUrl: 'http://wta', message: '', winthorStart: { running: true, port: 9195 } },
  startEnabled: true,
  phase: 'idle',
  feedback: null,
  ...over
});
const feedback = (over: Partial<LaunchFeedback>): LaunchFeedback => ({ id: 'r', routine, success: false, message: 'motivo', ...over });
const states = (i: TrailInput) => buildLaunchTrail(i).map((s) => s.state);
const failed = (kind: RoutineLaunchOutcomeKind) => input({ feedback: feedback({ error: 'WINTHOR_START_NOT_OPENED', outcome: { kind, detail: 'linha', objects: ['PCPEDIFV'] } }) });

describe('buildLaunchTrail', () => {
  it('pronta para abrir', () => expect(states(input())).toEqual(['ok', 'idle', 'ok', 'idle']));

  it.each([
    ['session', 0], ['dependencies', 1], ['oracle-client', 1], ['oracle', 1], ['crash', 2], ['network-dir', 2], ['file-in-use', 3], ['failed', 3], ['closed', 3], ['missing-file', 3]
  ] as const)('%s para na etapa certa', (kind, step) => {
    const got = states(failed(kind));
    expect(got.indexOf('fail')).toBe(step);
    expect(got.filter((s) => s === 'fail')).toHaveLength(1);
  });

  it('só diz "aberta" com a janela da rotina vista', () => {
    const last = (f: Partial<LaunchFeedback>) => buildLaunchTrail(input({ feedback: feedback({ success: true, ...f }) }))[3];
    expect(last({ outcome: { kind: 'opened', detail: '' }, elapsedMs: 3100 })).toMatchObject({ state: 'ok', text: 'Aberta em 3 s' });
    expect(last({ outcome: { kind: 'loaded', detail: '' } })).toMatchObject({ state: 'warn', text: 'Iniciada, janela não confirmada' });
    expect(last({ outcome: { kind: 'notice', detail: 'Atenção' } })).toMatchObject({ state: 'warn', text: 'Parou num aviso' });
    expect(last({})).toMatchObject({ state: 'warn', text: 'Pedido enviado, sem confirmação' });
  });

  it('com desfecho no log, o WinThor Start recebeu o pedido', () => {
    expect(buildLaunchTrail(failed('oracle-client'))[2]).toMatchObject({ state: 'ok', text: 'Recebeu o pedido' });
  });

  it('falha antes de qualquer pedido não marca etapas como certas', () => {
    expect(states(input({ feedback: feedback({ error: 'FILE_NOT_FOUND' }) }))).toEqual(['idle', 'idle', 'idle', 'fail']);
    expect(states(input({ feedback: feedback({ error: 'WINTHOR_START_TIMEOUT' }) }))).toEqual(['ok', 'idle', 'fail', 'idle']);
  });

  it('serviço fora do ar para no WinThor Start', () => {
    expect(states(input({ feedback: feedback({ error: 'PACKAGE_NEEDS_WINTHOR_START' }) }))[2]).toBe('fail');
    expect(states(input({ feedback: feedback({ error: 'WINTHOR_START_TIMEOUT' }) }))[2]).toBe('fail');
  });
});

describe('launchHelp', () => {
  const offline = { online: true, wtaUrl: 'http://wta', message: '', winthorStart: { running: false, port: 9195 } };

  it('oferece o instalador antes mesmo de tentar abrir um .PC, e não num .EXE', () => {
    expect(launchHelp(input({ karaf: offline }))?.actions[0]).toBe('download-start');
    expect(launchHelp(input({ karaf: offline, fileName: 'PCSIS316.EXE' }))).toBeNull();
  });

  it('banco atrasado lista os objetos e leva à 814', () => {
    expect(launchHelp(failed('dependencies'))).toMatchObject({ detail: expect.stringContaining('PCPEDIFV'), actions: ['objects', 'retry'] });
  });

  it('sem o Oracle Client, traz o texto do chamado e não manda trocar a versão', () => {
    const help = launchHelp(failed('oracle-client'));
    expect(help?.ticket).toContain('Oracle Client de 32 bits');
    expect(help?.actions).not.toContain('version');
  });

  it('parada num aviso mostra a ajuda mesmo com o pedido aceito; só iniciada não', () => {
    const success = (kind: RoutineLaunchOutcomeKind) => launchHelp(input({ feedback: feedback({ success: true, outcome: { kind, detail: 'Atenção' } }) }));
    expect(success('notice')?.raw).toEqual({ from: 'Aviso na tela', text: 'Atenção' });
    expect(success('notice')?.steps.join(' ')).toMatch(/rotina 500.*PC-0060/);
    expect(success('loaded')).toBeNull();
  });

  it('sem uma DLL, diz qual e traz o chamado', () => {
    const help = launchHelp(input({ feedback: feedback({ outcome: { kind: 'missing-file', detail: 'x', objects: ['DllInscE32.dll'] } }) }));
    expect(help?.title).toContain('DllInscE32.dll');
    expect(help?.ticket).toContain('Prod\\Lib');
  });

  it('abrir direto só aparece para .EXE', () => {
    const f = feedback({ karafOffline: true });
    expect(launchHelp(input({ feedback: f }))?.actions).not.toContain('direct');
    expect(launchHelp(input({ feedback: f, fileName: 'PCSIS316.EXE' }))?.actions).toContain('direct');
  });

  it('sem nada a resolver, ou no meio da abertura, não aparece', () => {
    expect(launchHelp(input())).toBeNull();
    expect(launchHelp({ ...failed('crash'), phase: 'launching' })).toBeNull();
  });

  it('monta o endereço do instalador pelo WTA configurado', () => expect(winthorStartInstallerUrl('http://srv:8181/')).toBe('http://srv:8181/winthor/launcher/v1/winthor-start.exe'));
});
