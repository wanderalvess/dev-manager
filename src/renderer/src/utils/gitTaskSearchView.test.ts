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

  it('falha de uma fonte aparece mesmo quando a outra achou tarefas', () => {
    expect(describeTaskSearch({ warnings: [{ source: 'jira', kind: 'failed', message: 'sem rede' }] }, 2)).toHaveLength(1);
  });
});
