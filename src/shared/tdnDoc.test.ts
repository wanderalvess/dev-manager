import { describe, expect, it } from 'vitest';
import type { JiraIssueDetails } from './jiraIssueDetails';
import { buildTdnTitle, buildTdnUserPrompt, cleanTdnSummary, normalizeTdnLabels, parseTdnAnswer, tdnRoutines } from './tdnDoc';

const issue = (over: Partial<JiraIssueDetails> = {}): JiraIssueDetails => ({
  issueKey: 'DDWMISSI-123',
  url: 'https://jira.example.com/browse/DDWMISSI-123',
  summary: 'Ajuste no preço (DEV 24H / QA 16H)',
  labels: [],
  components: [],
  fixVersions: [],
  customText: [],
  subtasks: [],
  links: [],
  comments: [],
  ...over
});

describe('título do TDN', () => {
  it('usa só o que a issue informa', () => {
    expect(buildTdnTitle(issue())).toBe('DDWMISSI-123 - DT - Ajuste no preço');
    const full = issue({ customText: [{ name: 'Repositório', value: 'winthor/PCSIS2030' }, { name: 'Ticket #', value: '#1234567' }] });
    expect(buildTdnTitle(full)).toBe('1234567 - DDWMISSI-123 - DT - 2030 - Ajuste no preço');
  });

  it('não repete a rotina que já abre o resumo', () => {
    expect(buildTdnTitle(issue({ summary: '2030 - Adequação', description: '*Repositório:* 2030' }))).toBe('DDWMISSI-123 - DT - 2030 - Adequação');
  });

  it('lê a rotina do repositório, sem confundir com outros números', () => {
    expect(tdnRoutines(issue({ customText: [{ name: 'Repositório', value: 'https://git.example.com/2024/PCSIS2075' }] }))).toEqual(['2075']);
    expect(tdnRoutines(issue({ description: 'Erro na rotina 316' }))).toEqual([]);
  });

  it('tira DEV e QA sem mexer no resto', () => {
    expect(cleanTdnSummary('Tela de login - DEV 24H / QA 16H')).toBe('Tela de login');
    expect(cleanTdnSummary('Corrige filtro (NF-e) [QA 8h]')).toBe('Corrige filtro (NF-e)');
  });
});

it('rótulos em minúsculo, com _, sem repetir e no máximo cinco', () => {
  expect(normalizeTdnLabels(['Nota Fiscal', 'nota_fiscal', 'Preço', 'a', 'b', 'c', 'd'])).toEqual(['nota_fiscal', 'preco', 'a', 'b', 'c']);
  expect(normalizeTdnLabels(undefined)).toEqual([]);
});

it('o texto para a IA não leva o nome de quem comentou', () => {
  const prompt = buildTdnUserPrompt(issue({ comments: [{ author: 'Fulano de Tal', body: 'Validado na 39' }] }));
  expect(prompt).toContain('Validado na 39');
  expect(prompt).not.toContain('Fulano');
});

it('aproveita a resposta com cerca de código e recusa a que não é JSON', () => {
  expect(parseTdnAnswer('```json\n{"situacao":" A ","solucao":"","rotulos":["X Y"]}\n```')).toEqual({ situation: 'A', solution: '', labels: ['x_y'] });
  expect(parseTdnAnswer('Não consegui')).toBeNull();
  expect(parseTdnAnswer('{"situacao":"","solucao":""}')).toBeNull();
});
