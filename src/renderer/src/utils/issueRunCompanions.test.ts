import { describe, expect, it } from 'vitest';
import type { JiraVersionMention, RoutineItem } from '../../../shared/types';
import { installedInfo, planLines, suggestCompanions } from './issueRunCompanions';

const m = (routine: string | undefined, version: string, day = '20'): JiraVersionMention => ({
  routine,
  version,
  issueKey: 'WIN-9',
  source: 'comment',
  created: `2026-12-${day}T10:00:00.000+0000`
});
const routines = [{ id: 'a', name: 'PCSIS2075.EXE', module: 'Prod', fullPath: 'x', sizeMb: '1 MB', isFavorite: false, fileVersion: '39.0.6.80' }] as RoutineItem[];

describe('suggestCompanions', () => {
  const cited = [m('2030', '39.0.0.122'), m('2075', '40.0.3.35'), m('2075', '39.0.6.85'), m('2075', '39.0.6.90', '10'), m('316', '38.0.0.1'), m(undefined, '39.0.2.51')];

  it('traz a outra rotina no mesmo ciclo, na versão citada por último', () => {
    expect(suggestCompanions(cited, '2030', '39.0.0.122')).toEqual([{ key: '2075|39.0.6.85', routine: '2075', version: '39.0.6.85', origin: 'WIN-9 · comentário' }]);
    expect(suggestCompanions(cited, '2030', '40.0.0.33').map((c) => c.version)).toEqual(['40.0.3.35']);
  });

  it('sem rotina ou versão escolhida não sugere nada', () => {
    expect(suggestCompanions(cited, undefined, '39.0.0.122')).toEqual([]);
    expect(suggestCompanions(cited, '2030', null)).toEqual([]);
  });
});

describe('plano de instalação', () => {
  it('diz o que será substituído', () => {
    expect(planLines([{ routine: '2030', version: '39.0.0.122' }, { routine: '2075', version: '39.0.6.85' }], routines)).toEqual([
      'Rotina 2030: 39.0.0.122 (não instalada hoje)',
      'Rotina 2075: 39.0.6.85 (substitui a 39.0.6.80)'
    ]);
    expect(installedInfo(routines, { routine: '2075', version: '39.0.6.80' })).toEqual({ version: '39.0.6.80', state: 'same' });
  });
});
