import { describe, expect, it } from 'vitest';
import { extractVersions, isSafeIssueKey, mentionsFromIssue, parseJiraIssueKey, sortMentionsNewestFirst } from './jiraIssueVersions';

describe('parseJiraIssueKey', () => {
  it('aceita a chave em qualquer caixa e o link da issue', () => {
    expect(parseJiraIssueKey('win-123')).toBe('WIN-123');
    expect(parseJiraIssueKey(' DDWMISSI-4567 ')).toBe('DDWMISSI-4567');
    expect(parseJiraIssueKey('https://jira.exemplo.com/browse/WIN-9?focusedId=1')).toBe('WIN-9');
    expect(parseJiraIssueKey('https://jira.exemplo.com/projects/WIN/board?selectedIssue=WIN-77')).toBe('WIN-77');
  });

  it('recusa número solto e texto que pode virar JQL', () => {
    expect(parseJiraIssueKey('12345')).toBeNull();
    expect(parseJiraIssueKey('PCSIS132')).toBeNull();
    expect(parseJiraIssueKey('WIN-1 OR project = X')).toBeNull();
    expect(isSafeIssueKey('WIN-1")')).toBe(false);
  });
});

describe('extractVersions', () => {
  it('acha a versão com # e sem #', () => {
    expect(extractVersions('Liberada a #38.0.0.172 e depois 38.0.0.180.')).toEqual([
      { version: '38.0.0.172', routine: undefined },
      { version: '38.0.0.180', routine: undefined }
    ]);
  });

  it('ignora IP, versão de biblioteca e data quando não tem #', () => {
    expect(extractVersions('Servidor 192.168.0.10, lib 1.2.3.4 e 10.0.0.5')).toEqual([]);
    expect(extractVersions('Com # vale qualquer uma: #1.2.3.4')).toEqual([{ version: '1.2.3.4', routine: undefined }]);
  });

  it('não corta um número maior pela metade', () => {
    expect(extractVersions('38.0.0.172.5 e 138.0.0.1')).toEqual([]);
  });

  it('liga a rotina quando a linha cita uma só', () => {
    const text = 'Rotina 132: #38.0.0.172\nPCSIS2075 versão 38.0.1.5';
    expect(extractVersions(text)).toEqual([
      { version: '38.0.0.172', routine: '132' },
      { version: '38.0.1.5', routine: '2075' }
    ]);
  });

  it('sem rotina na linha usa a única do texto; com duas, deixa em branco', () => {
    expect(extractVersions('Ajuste na PCSIS132.\nVersão 38.0.0.172')).toEqual([{ version: '38.0.0.172', routine: '132' }]);
    expect(extractVersions('PCSIS132 e PCSIS125 na versão 38.0.0.172')).toEqual([{ version: '38.0.0.172', routine: undefined }]);
  });

  it('texto vazio não quebra', () => {
    expect(extractVersions('')).toEqual([]);
  });
});

describe('mentionsFromIssue', () => {
  it('junta as partes e fica com a citação mais recente da mesma versão', () => {
    const mentions = mentionsFromIssue('WIN-1', [
      { source: 'description', text: 'Entrega #38.0.0.172' },
      { source: 'comment', text: 'Liberada #38.0.0.172', author: 'Fulana', created: '2026-12-10T10:00:00.000+0000' },
      { source: 'comment', text: 'Corrigida #38.0.0.180', author: 'Beltrano', created: '2026-12-12T10:00:00.000+0000' }
    ]);
    expect(mentions).toHaveLength(2);
    expect(mentions.find((m) => m.version === '38.0.0.172')).toMatchObject({ source: 'comment', author: 'Fulana', issueKey: 'WIN-1' });
  });

  it('a rotina citada só no título vale para a versão do comentário', () => {
    const mentions = mentionsFromIssue('WIN-1', [
      { source: 'summary', text: 'Ajuste na rotina 132' },
      { source: 'comment', text: 'Liberada #38.0.0.172', created: '2026-12-10T10:00:00.000+0000' }
    ]);
    expect(mentions).toEqual([expect.objectContaining({ version: '38.0.0.172', routine: '132' })]);
  });

  it('com duas rotinas na issue, não chuta a de uma versão sem rotina na linha', () => {
    const mentions = mentionsFromIssue('WIN-1', [
      { source: 'summary', text: 'Ajuste na rotina 132 e na PCSIS125' },
      { source: 'comment', text: 'Liberada #38.0.0.172' }
    ]);
    expect(mentions[0].routine).toBeUndefined();
  });
});

describe('sortMentionsNewestFirst', () => {
  it('ordena por data e deixa as sem data no fim', () => {
    const mk = (version: string, created?: string) => ({ version, issueKey: 'W-1', source: 'comment' as const, created });
    expect(sortMentionsNewestFirst([mk('a', '2026-12-01T00:00:00Z'), mk('b'), mk('c', '2026-12-09T00:00:00Z')]).map((m) => m.version)).toEqual(['c', 'a', 'b']);
  });
});
