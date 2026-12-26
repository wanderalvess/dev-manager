import { describe, expect, it } from 'vitest';
import type { JiraVersionMention, RoutineItem } from '../../../shared/types';
import {
  availableFilters,
  compareInstalled,
  differsFromSaved,
  filterMentions,
  findInstalledRoutine,
  findSavedMention,
  groupByRoutine,
  hasBranches,
  installStages,
  parseRoutineInput,
  parseVersionInput,
  toRunVersion
} from './issueRunVersion';

const mention = (over: Partial<JiraVersionMention>): JiraVersionMention => ({
  version: '38.0.0.172',
  routine: '316',
  issueKey: 'WIN-1235',
  source: 'comment',
  branch: 'master',
  ...over
});

describe('versão gravada no fluxo', () => {
  it('acha a citação da mesma rotina quando duas rotinas têm a mesma versão', () => {
    const list = [mention({ routine: '2075' }), mention({ routine: '2030' })];
    expect(findSavedMention(list, { version: '38.0.0.172', routine: '2030' })?.routine).toBe('2030');
    expect(findSavedMention(list, { version: '38.0.0.172', routine: '316' })).toBeUndefined();
    expect(findSavedMention(list, undefined)).toBeUndefined();
  });

  it('avisa quando a escolha é outra versão ou outra rotina', () => {
    const saved = { version: '39.0.0.122', routine: '2030' };
    expect(differsFromSaved(saved, '40.0.0.33', '2030')).toBe(true);
    expect(differsFromSaved(saved, '39.0.0.122', '2075')).toBe(true);
    expect(differsFromSaved(saved, '39.0.0.122', '2030')).toBe(false);
    expect(differsFromSaved(saved, null, undefined)).toBe(false);
    expect(differsFromSaved(undefined, '39.0.0.122', '2030')).toBe(false);
  });
});

const routine = (name: string, fileVersion?: string): RoutineItem => ({
  id: name,
  name,
  module: 'Prod',
  fullPath: `x/${name}`,
  sizeMb: '1 MB',
  isFavorite: false,
  fileVersion
});

describe('parseVersionInput', () => {
  it('aceita quatro números e normaliza zeros à esquerda', () => {
    expect(parseVersionInput('38.0.0.172')).toBe('38.0.0.172');
    expect(parseVersionInput(' #38.00.00.172 ')).toBe('38.0.0.172');
  });
  it('recusa formato diferente', () => {
    expect(parseVersionInput('38.0.172')).toBeNull();
    expect(parseVersionInput('abc')).toBeNull();
    expect(parseVersionInput('38.0.0.172.1')).toBeNull();
  });
});

describe('parseRoutineInput', () => {
  it('lê código, PCSIS e "rotina"', () => {
    expect(parseRoutineInput('316')).toBe('316');
    expect(parseRoutineInput('PCSIS0316')).toBe('316');
    expect(parseRoutineInput('rotina 316')).toBe('316');
  });
  it('recusa o que não é código', () => {
    expect(parseRoutineInput('')).toBeNull();
    expect(parseRoutineInput('3')).toBeNull();
    expect(parseRoutineInput('abc')).toBeNull();
  });
});

describe('filtros por branch', () => {
  const list = [mention({}), mention({ version: '37.2.0.90', branch: 'support' }), mention({ version: '1.2.3.4', branch: undefined })];
  it('lista só as branches presentes, com "all" na frente', () => {
    expect(availableFilters(list)).toEqual(['all', 'master', 'support']);
    expect(availableFilters([mention({ branch: undefined })])).toEqual([]);
  });
  it('filtra pela branch; sem branch só aparece em "all"', () => {
    expect(filterMentions(list, 'support')).toHaveLength(1);
    expect(filterMentions(list, 'all')).toHaveLength(3);
  });
});

describe('toRunVersion', () => {
  it('monta a versão do fluxo sem campos vazios', () => {
    expect(toRunVersion(mention({}), '316', '2026-12-12T10:00:00Z')).toEqual({
      version: '38.0.0.172',
      routine: '316',
      branch: 'master',
      source: 'WIN-1235',
      installedAt: '2026-12-12T10:00:00Z'
    });
    expect(toRunVersion(mention({ branch: undefined }), undefined, undefined, true)).toEqual({
      version: '38.0.0.172',
      source: 'WIN-1235',
      skipped: true
    });
  });
});

describe('groupByRoutine', () => {
  it('junta por rotina na ordem recebida e deixa sem rotina por último', () => {
    const list = [
      mention({ routine: undefined, version: '40.0.0.1' }),
      mention({ routine: '2075', version: '39.0.0.5' }),
      mention({ routine: '2030', version: '39.0.0.4' }),
      mention({ routine: '2075', version: '38.0.0.3' })
    ];
    expect(groupByRoutine(list).map((g) => [g.routine, g.mentions.map((m) => m.version)])).toEqual([
      ['2075', ['39.0.0.5', '38.0.0.3']],
      ['2030', ['39.0.0.4']],
      [undefined, ['40.0.0.1']]
    ]);
    expect(groupByRoutine([])).toEqual([]);
  });
});

describe('hasBranches', () => {
  it('só é verdadeiro quando alguma citação tem branch', () => {
    expect(hasBranches([mention({ branch: undefined }), mention({})])).toBe(true);
    expect(hasBranches([mention({ branch: undefined })])).toBe(false);
  });
});

describe('findInstalledRoutine', () => {
  const all = [routine('PCSIS132.EXE'), routine('316.EXE', '38.0.0.168'), routine('PCSIS3160.EXE')];
  it('acha pelo código, com ou sem PCSIS', () => {
    expect(findInstalledRoutine(all, '316')?.fileVersion).toBe('38.0.0.168');
    expect(findInstalledRoutine(all, '132')?.name).toBe('PCSIS132.EXE');
  });
  it('não confunde 316 com 3160 e devolve undefined quando não há', () => {
    expect(findInstalledRoutine([routine('PCSIS3160.EXE')], '316')).toBeUndefined();
  });
});

describe('compareInstalled', () => {
  it('compara número a número', () => {
    expect(compareInstalled('38.0.0.168', '38.0.0.172')).toBe('outdated');
    expect(compareInstalled('38.0.0.172', '38.0.0.172')).toBe('same');
    expect(compareInstalled('38.0.0.1000', '38.0.0.172')).toBe('newer');
    expect(compareInstalled('39.0.0.1', '38.9.9.9')).toBe('newer');
  });
  it('sem formato conhecido não afirma nada', () => {
    expect(compareInstalled(undefined, '38.0.0.172')).toBe('unknown');
    expect(compareInstalled('38.0', '38.0.0.172')).toBe('unknown');
  });
});

describe('installStages', () => {
  it('em andamento, segue a fase avisada: o backup só começa junto da instalação', () => {
    const at = (fase?: 'downloading' | 'extracting' | 'installing') => installStages('running', true, undefined, fase).map((s) => `${s.id}:${s.status}`);
    expect(at()).toEqual(['download:active', 'backup:pending', 'install:pending']);
    expect(at('extracting')).toEqual(at('downloading'));
    expect(at('installing')).toEqual(['download:done', 'backup:active', 'install:active']);
  });
  it('concluída: backup feito só se houve arquivo anterior', () => {
    expect(installStages('done', true, 'x.bak').map((s) => s.status)).toEqual(['done', 'done', 'done']);
    expect(installStages('done', true)[1]).toMatchObject({ status: 'skipped', detail: 'não havia rotina instalada' });
    expect(installStages('done', false)[1]).toMatchObject({ status: 'skipped', detail: 'desligado' });
  });
  it('antes de começar ou com erro, pendentes', () => {
    expect(installStages('idle', true).every((s) => s.status === 'pending')).toBe(true);
    expect(installStages('error', true).every((s) => s.status === 'pending')).toBe(true);
  });
});
