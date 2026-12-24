import { describe, expect, it } from 'vitest';
import { describeTaskSearch } from './gitTaskSearchView';

describe('describeTaskSearch', () => {
  it('não diz nada antes da busca terminar nem quando achou e nada falhou', () => {
    expect(describeTaskSearch(null, 0)).toEqual([]);
    expect(describeTaskSearch({ warnings: [{ source: 'azure', kind: 'not-configured' }] }, 3)).toEqual([]);
  });

  it('separa sem resultado, sem cadastro e falha', () => {
    expect(describeTaskSearch({ warnings: [] }, 0).map((n) => n.text)).toEqual(['Nenhuma tarefa encontrada.']);
    expect(describeTaskSearch({ warnings: [{ source: 'jira', kind: 'not-configured' }] }, 0)).toEqual([
      { text: 'Jira não configurado.', failed: false, settingsTab: 'tokens' }
    ]);
    expect(describeTaskSearch({ warnings: [{ source: 'azure', kind: 'failed', message: 'o token venceu' }] }, 0)).toEqual([
      { text: 'Não consegui consultar o Azure DevOps: o token venceu.', failed: true, settingsTab: 'azure' }
    ]);
  });

  it('sem Jira, diz que o Azure foi consultado só em repositório do Azure com token', () => {
    const noJira = { source: 'jira', kind: 'not-configured' } as const;
    const noAzure = { source: 'azure', kind: 'not-configured' } as const;
    const texts = (warnings: Parameters<typeof describeTaskSearch>[0]) => describeTaskSearch(warnings, 0, true).map((n) => n.text);
    expect(texts({ warnings: [noJira] })).toEqual(['Nenhuma tarefa encontrada no Azure DevOps.', 'Jira não configurado.']);
    expect(texts({ warnings: [noJira, noAzure] })).toEqual(['Jira não configurado.', 'Azure DevOps não configurado.']);
    expect(texts({ warnings: [noJira, { source: 'azure', kind: 'failed', message: 'sem rede' }] })).toEqual([
      'Não consegui consultar o Azure DevOps: sem rede.',
      'Jira não configurado.'
    ]);
  });

  it('falha de uma fonte aparece mesmo quando a outra achou tarefas', () => {
    expect(describeTaskSearch({ warnings: [{ source: 'jira', kind: 'failed', message: 'sem rede' }] }, 2)).toHaveLength(1);
  });
});
