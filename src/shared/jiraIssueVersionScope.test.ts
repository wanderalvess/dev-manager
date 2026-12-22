import { describe, expect, it } from 'vitest';
import type { JiraVersionMention } from './azureRoutineTypes';
import { routinesFromTitle, scopeVersions } from './jiraIssueVersionScope';

const m = (version: string, issueKey: string, over: Partial<JiraVersionMention> = {}): JiraVersionMention => ({
  version,
  issueKey,
  source: 'comment',
  created: '2026-12-20T10:00:00.000+0000',
  ...over
});
const list = (items: JiraVersionMention[]) => items.map((i) => i.version).sort();
const TITLE = '2030 - Adequação de NF-e';

describe('routinesFromTitle', () => {
  it('lê a rotina que abre o título', () => {
    expect(routinesFromTitle(TITLE)).toEqual(['2030']);
    expect(routinesFromTitle('[QA] 2030/2075 - Ajuste')).toEqual(['2030', '2075']);
    expect(routinesFromTitle('Ajuste de 2030 itens')).toEqual([]);
    expect(routinesFromTitle(undefined)).toEqual([]);
  });
});

describe('scopeVersions', () => {
  const delivered = ['40.0.0.33', '39.0.0.122', '38.0.0.183'].map((v) => m(v, 'WIN-2', { routine: '2030' }));

  it('versão de issue vinculada, sem rotina ou só na descrição não se mistura com as da issue', () => {
    const r = scopeVersions(
      [
        ...delivered,
        m('37.0.2.622', 'WIN-3', { routine: '2030', source: 'description', created: undefined }),
        m('40.0.3.35', 'WIN-9', { routine: '2075' }),
        m('38.0.8.109', 'WIN-9')
      ],
      new Set(['WIN-9']),
      TITLE,
      {}
    );
    expect(list(r.versions)).toEqual(['38.0.0.183', '39.0.0.122', '40.0.0.33']);
    expect(list(r.others)).toEqual(['37.0.2.622', '38.0.8.109', '40.0.3.35']);
  });

  it('build mais recente de uma vinculada não toma o lugar da versão da issue', () => {
    const r = scopeVersions(
      [...delivered, m('39.0.0.999', 'WIN-9', { routine: '2030', created: '2026-12-22T10:00:00.000+0000' })],
      new Set(['WIN-9']),
      TITLE,
      { master: 39 }
    );
    expect(list(r.versions)).toEqual(['39.0.0.122']);
    expect(list(r.others)).toEqual(['39.0.0.999']);
  });

  it('subtarefa de outra rotina vai para as outras quando o título diz a rotina', () => {
    const r = scopeVersions([...delivered, m('40.0.3.35', 'WIN-4', { routine: '2075' })], new Set(), TITLE, {});
    expect(list(r.others)).toEqual(['40.0.3.35']);
  });

  it('número no título que não é rotina de nenhuma versão não esconde nada', () => {
    const r = scopeVersions(delivered, new Set(), '2026 - Planejamento', {});
    expect(r.versions).toHaveLength(3);
    expect(r.others).toEqual([]);
  });

  it('sem entrega em comentário, vale a versão da descrição', () => {
    const r = scopeVersions([m('38.0.0.100', 'WIN-1', { source: 'description', created: undefined })], new Set(), TITLE, {});
    expect(list(r.versions)).toEqual(['38.0.0.100']);
  });
});
