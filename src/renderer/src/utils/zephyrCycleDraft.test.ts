import { describe, expect, it } from 'vitest';
import { cycleDraftForIssue } from './zephyrCycleDraft';

describe('cycleDraftForIssue', () => {
  it('na primeira carga, sugere o nome da issue', () => {
    expect(cycleDraftForIssue({ issueKey: '', name: '', keys: '' }, 'PROJ-1')).toEqual({ issueKey: 'PROJ-1', name: 'Ciclo PROJ-1', keys: '' });
  });

  it('ao trocar de issue, não leva o nome automático nem as chaves da anterior', () => {
    expect(cycleDraftForIssue({ issueKey: 'PROJ-1', name: 'Ciclo PROJ-1', keys: 'PROJ-T10' }, 'PROJ-2')).toEqual({
      issueKey: 'PROJ-2',
      name: 'Ciclo PROJ-2',
      keys: ''
    });
  });

  it('mantém o nome escrito pela pessoa, mas não as chaves', () => {
    expect(cycleDraftForIssue({ issueKey: 'PROJ-1', name: 'Release 40', keys: 'PROJ-T10' }, 'PROJ-2')).toMatchObject({ name: 'Release 40', keys: '' });
  });

  it('recarregar a mesma issue mantém as chaves', () => {
    expect(cycleDraftForIssue({ issueKey: 'PROJ-1', name: 'Ciclo PROJ-1', keys: 'PROJ-T10' }, 'PROJ-1').keys).toBe('PROJ-T10');
  });
});
