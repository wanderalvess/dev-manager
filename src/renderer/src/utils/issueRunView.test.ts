import { describe, expect, it } from 'vitest';
import type { IssueRun, IssueRunCase, IssueRunListItem } from '../../../shared/issueRun';
import {
  casesOutsideCycle,
  errorText,
  listItemHint,
  parseCaseKeys,
  runIncomplete,
  selectableKeys,
  stageSubtitle,
  startLabel,
  stepState,
  toggledSelection,
  withSelection
} from './issueRunView';

const makeCase = (key: string, extra: Partial<IssueRunCase> = {}): IssueRunCase => ({ key, name: key, selected: false, ...extra });
const makeRun = (extra: Partial<IssueRun> = {}): IssueRun => ({
  id: 'WIN-1__20260101-000000',
  issueKey: 'WIN-1',
  stage: 'issue',
  cases: [],
  zephyr: { status: 'idle', cases: [] },
  jira: { status: 'idle', attached: [] },
  createdAt: '',
  updatedAt: '',
  ...extra
});

describe('errorText', () => {
  it('tira o prefixo do Electron', () => {
    expect(errorText(new Error("Error invoking remote method 'issue-run:get': Error: Issue não encontrada"))).toBe('Issue não encontrada');
  });
});

describe('stepState', () => {
  it('marca feito, atual e pendente', () => {
    expect(stepState('cases', 'version')).toBe('done');
    expect(stepState('cases', 'cases')).toBe('current');
    expect(stepState('cases', 'run')).toBe('pending');
  });
});

describe('stageSubtitle', () => {
  it('mostra a issue, a versão e a contagem de casos já alcançados', () => {
    const run = makeRun({
      stage: 'cases',
      version: { version: '38.0.0.172' },
      cases: [makeCase('W-T1', { selected: true }), makeCase('W-T2', { selected: true }), makeCase('W-T3')]
    });
    expect(stageSubtitle(run, 'issue')).toBe('WIN-1');
    expect(stageSubtitle(run, 'version')).toBe('38.0.0.172');
    expect(stageSubtitle(run, 'cases')).toBe('2 casos');
    expect(stageSubtitle(run, 'run')).toBe('');
  });

  it('conta o caso em execução', () => {
    const done = { total: 2, passed: 2, failed: 0, blocked: 0, pending: 0, verdict: 'passed' as const };
    const todo = { ...done, passed: 0, pending: 2, verdict: 'pending' as const };
    const run = makeRun({
      stage: 'run',
      cases: [makeCase('W-T1', { selected: true, sessionId: 'a', summary: done }), makeCase('W-T2', { selected: true, sessionId: 'b', summary: todo })]
    });
    expect(stageSubtitle(run, 'run')).toBe('1 de 2 casos prontos');
    expect(runIncomplete(run)).toBe(false);
    // Já no Envio, com passos sem resultado: a trilha avisa em vez de dar a etapa por concluída.
    expect(stageSubtitle({ ...run, stage: 'send' }, 'run')).toBe('2 passos pendentes');
    expect(runIncomplete({ ...run, stage: 'send' })).toBe(true);
    const finished = { ...run, stage: 'send' as const, cases: run.cases.map((c) => ({ ...c, summary: done })) };
    expect(stageSubtitle(finished, 'run')).toBe('2 casos');
    expect(runIncomplete(finished)).toBe(false);
  });
});

describe('listItemHint', () => {
  const item = (extra: Partial<IssueRunListItem>): IssueRunListItem => ({
    id: 'x',
    issueKey: 'WIN-1',
    stage: 'run',
    casesCount: 5,
    selectedCount: 3,
    updatedAt: '',
    zephyr: 'idle',
    jira: 'idle',
    ...extra
  });
  it('descreve onde parou', () => expect(listItemHint(item({}))).toBe('Parou em Execução · 3 de 5 casos'));
  it('diz o que falta enviar', () => expect(listItemHint(item({ stage: 'send', zephyr: 'sent' }))).toBe('Falta enviar ao Jira'));
});

describe('parseCaseKeys', () => {
  it('aceita vírgula, espaço e linha, sem repetir', () => {
    expect(parseCaseKeys('win-t1, WIN-T2\nWIN-T1;x')).toEqual({ keys: ['WIN-T1', 'WIN-T2'], invalid: ['X'] });
  });
});

describe('seleção', () => {
  const cases = [makeCase('A-T1', { selected: true }), makeCase('A-T2')];
  it('marca e desmarca', () => {
    expect(toggledSelection(cases, 'A-T2', true)).toEqual(['A-T1', 'A-T2']);
    expect(toggledSelection(cases, 'A-T1', false)).toEqual([]);
  });
  it('aplica localmente', () => expect(withSelection(cases, ['A-T2']).map((c) => c.selected)).toEqual([false, true]));
  it('acha os marcados fora do ciclo e não os inclui em "marcar todos"', () => {
    const list = [makeCase('A-T1', { inCycle: false, selected: true }), makeCase('A-T2', { inCycle: true }), makeCase('A-T3', { inCycle: false }), makeCase('A-T4')];
    expect(casesOutsideCycle(makeRun({ cases: list })).map((c) => c.key)).toEqual(['A-T1']);
    expect(selectableKeys(list)).toEqual(['A-T2', 'A-T4']);
  });
});

describe('startLabel', () => {
  it('concorda no singular', () => {
    expect(startLabel(1)).toBe('Iniciar execução de 1 caso');
    expect(startLabel(3)).toBe('Iniciar execução de 3 casos');
    expect(startLabel(0)).toBe('Iniciar execução');
  });
});
