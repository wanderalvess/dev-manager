import { describe, expect, it } from 'vitest';
import { extractVersions, isSafeIssueKey, mentionsFromIssue, parseJiraIssueKey, buildBranchCycles, latestPerBranch, latestPerLine, normalizeVersion, sortMentionsNewestFirst } from './jiraIssueVersions';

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

describe('normalizeVersion', () => {
  it('tira zeros à esquerda', () => {
    expect(normalizeVersion('38.00.00.140')).toBe('38.0.0.140');
    expect(normalizeVersion('38.0.0.140')).toBe('38.0.0.140');
  });
});

describe('latestPerLine', () => {
  const mk = (version: string, issueKey: string, created?: string, routine = '2030') => ({ version, routine, issueKey, source: 'comment' as const, created });
  it('junta a mesma versão citada em várias issues', () => {
    const out = latestPerLine([mk('38.0.0.140', 'A-1', '2026-12-01T00:00:00Z'), mk('38.0.0.140', 'A-2', '2026-12-05T00:00:00Z')]);
    expect(out).toHaveLength(1);
    expect(out[0].issueKey).toBe('A-2');
  });
  it('mantém só a build do comentário mais recente de cada ciclo', () => {
    const out = latestPerLine([
      mk('38.0.0.140', 'A-1', '2026-12-01T00:00:00Z'),
      mk('38.0.0.150', 'A-2', '2026-12-09T00:00:00Z'),
      mk('40.0.0.12', 'A-3', '2026-12-04T00:00:00Z')
    ]);
    expect(out.map((m) => m.version).sort()).toEqual(['38.0.0.150', '40.0.0.12']);
  });
  it('sem data, vale a build maior; com data ganha da sem data', () => {
    expect(latestPerLine([mk('38.0.0.140', 'A-1'), mk('38.0.0.150', 'A-2')])[0].version).toBe('38.0.0.150');
    expect(latestPerLine([mk('38.0.0.999', 'A-1'), mk('38.0.0.140', 'A-2', '2026-12-01T00:00:00Z')])[0].version).toBe('38.0.0.140');
  });
  it('rotinas diferentes não se misturam', () => {
    expect(latestPerLine([mk('38.0.0.140', 'A-1', undefined, '2030'), mk('38.0.0.141', 'A-1', undefined, '132')])).toHaveLength(2);
  });
});

describe('buildBranchCycles e latestPerBranch', () => {
  const cycles = buildBranchCycles({ supportBranch: 'support/38.0', releaseBranch: 'release/41.0', masterCycle: '39', developCycle: '40', releaseActive: false });
  const mk = (version: string, issueKey: string, created?: string) => ({ version, routine: '2030', issueKey, source: 'comment' as const, created });

  it('suporte vem da branch, master e develop dos números; release só no período', () => {
    expect(cycles).toEqual({ master: 39, develop: 40, support: 38 });
    expect(buildBranchCycles({ releaseBranch: 'release/41.0', releaseActive: true }).release).toBe(41);
  });

  it('traz a última build de cada branch, marcada, e ignora ciclo antigo', () => {
    const out = latestPerBranch(
      [
        mk('38.0.0.140', 'A-1', '2026-12-01T00:00:00Z'),
        mk('38.0.0.150', 'A-2', '2026-12-09T00:00:00Z'),
        mk('39.0.0.7', 'A-3', '2026-12-03T00:00:00Z'),
        mk('40.0.0.12', 'A-4', '2026-12-04T00:00:00Z'),
        mk('37.0.2.622', 'A-5', '2026-12-05T00:00:00Z')
      ],
      cycles
    );
    expect(out.map((m) => [m.branch, m.version])).toEqual([['master', '39.0.0.7'], ['develop', '40.0.0.12'], ['support', '38.0.0.150']]);
  });

  it('sem mapa configurado, cai na última por ciclo', () => {
    expect(latestPerBranch([mk('38.0.0.140', 'A-1'), mk('38.0.0.150', 'A-2')], {})).toHaveLength(1);
  });
});

describe('versão citada com e sem a rotina', () => {
  const mk = (version: string, issueKey: string, routine?: string, created = '2026-12-21T20:38:00Z') => ({ version, routine, issueKey, source: 'comment' as const, created });

  it('a subtarefa sem rotina não duplica a versão da issue pai', () => {
    const out = latestPerBranch([mk('39.0.0.122', 'P-1', '2030'), mk('39.0.0.122', 'P-2')], { master: 39 });
    expect(out).toHaveLength(1);
    expect(out[0]).toMatchObject({ version: '39.0.0.122', routine: '2030' });
    expect(latestPerLine([mk('39.0.0.122', 'P-1', '2030'), mk('39.0.0.122', 'P-2')])).toHaveLength(1);
  });

  it('build mais nova sem rotina vale como a da única rotina da busca', () => {
    const out = latestPerLine([mk('39.0.0.122', 'P-1', '2030', '2026-12-20T10:00:00Z'), mk('39.0.0.123', 'P-2')]);
    expect(out).toEqual([expect.objectContaining({ version: '39.0.0.123', routine: '2030' })]);
  });

  it('com várias rotinas, herda só a que cita a mesma versão', () => {
    const out = latestPerLine([mk('39.0.0.1', 'P-1', '2030'), mk('40.0.0.2', 'P-1', '132'), mk('40.0.0.2', 'P-2')]);
    expect(out.map((m) => [m.version, m.routine])).toEqual([['39.0.0.1', '2030'], ['40.0.0.2', '132']]);
  });
});
