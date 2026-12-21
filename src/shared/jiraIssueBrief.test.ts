import { describe, expect, it } from 'vitest';
import { JIRA_BRIEF_DESCRIPTION_LIMIT, JIRA_BRIEF_MAX_SUBTASKS, parseIssueBrief } from './jiraIssueBrief';

describe('parseIssueBrief', () => {
  it('lê descrição e subtarefas com url', () => {
    const brief = parseIssueBrief('https://jira.x', {
      fields: { description: ' Texto  ', subtasks: [{ key: 'WT-2', fields: { summary: 'Sub', status: { name: 'Aberta' } } }] }
    });
    expect(brief).toEqual({ description: 'Texto', subtasks: [{ key: 'WT-2', summary: 'Sub', status: 'Aberta', url: 'https://jira.x/browse/WT-2' }] });
  });

  it('tolera campos ausentes e dados inválidos', () => {
    expect(parseIssueBrief('https://jira.x', undefined)).toEqual({ description: undefined, subtasks: [] });
    expect(parseIssueBrief('https://jira.x', { fields: { description: null, subtasks: [null, { fields: {} }, { key: 'A-1' }] } })).toEqual({
      description: undefined,
      subtasks: [{ key: 'A-1', summary: '', status: undefined, url: 'https://jira.x/browse/A-1' }]
    });
  });

  it('corta descrição longa e limita subtarefas', () => {
    const subtasks = Array.from({ length: 40 }, (_, i) => ({ key: `A-${i}`, fields: { summary: 's' } }));
    const brief = parseIssueBrief('https://jira.x', { fields: { description: 'a'.repeat(5000), subtasks } });
    expect(brief.description!.length).toBe(JIRA_BRIEF_DESCRIPTION_LIMIT + 1);
    expect(brief.subtasks).toHaveLength(JIRA_BRIEF_MAX_SUBTASKS);
  });
});
