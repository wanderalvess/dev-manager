import { describe, it, expect } from 'vitest';
import { jiraFieldText, parseJiraIssue } from './jiraIssueDetails';

describe('jiraIssueDetails', () => {
  it('lê texto de documento ADF', () => {
    const adf = { type: 'doc', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'Linha ' }, { type: 'text', text: 'um' }] }, { type: 'paragraph', content: [{ type: 'text', text: 'dois' }] }] };
    expect(jiraFieldText(adf)).toBe('Linha um\ndois');
  });

  it('resume a issue com custom fields de texto, vínculos e comentários', () => {
    const details = parseJiraIssue('DDWMISSI-6147', 'https://jira.test', {
      names: { customfield_1: 'Critérios de aceite', customfield_2: 'Sprint' },
      fields: {
        summary: 'Integrar lotes',
        issuetype: { name: 'Débito técnico' },
        status: { name: 'Em andamento' },
        assignee: { displayName: 'Dev' },
        labels: ['matcon'],
        components: [{ name: 'Integração' }],
        description: 'Copiar identificacaoProdutoLote',
        customfield_1: 'Lote informado prevalece',
        customfield_2: '2026-10-01T00:00:00',
        issuelinks: [{ type: { outward: 'bloqueia' }, outwardIssue: { key: 'DDWMISSI-6149', fields: { summary: 'Develop', status: { name: 'Feito' } } } }],
        subtasks: [{ key: 'DDWMISSI-6150', fields: { summary: 'Teste' } }],
        comment: { comments: [{ author: { displayName: 'QA' }, created: '2026-12-01', body: 'Usar produto 20' }] }
      }
    });
    expect(details).toMatchObject({
      summary: 'Integrar lotes',
      type: 'Débito técnico',
      assignee: 'Dev',
      components: ['Integração'],
      description: 'Copiar identificacaoProdutoLote',
      customText: [{ name: 'Critérios de aceite', value: 'Lote informado prevalece' }],
      links: [{ relation: 'bloqueia', key: 'DDWMISSI-6149', status: 'Feito' }],
      subtasks: [{ key: 'DDWMISSI-6150' }],
      comments: [{ author: 'QA', body: 'Usar produto 20' }],
      url: 'https://jira.test/browse/DDWMISSI-6147'
    });
  });
});
