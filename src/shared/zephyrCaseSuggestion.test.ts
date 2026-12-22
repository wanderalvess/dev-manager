import { describe, expect, it } from 'vitest';
import type { JiraIssueDetails } from './jiraIssueDetails';
import { buildSuggestPrompt, parseSuggestedCases } from './zephyrCaseSuggestion';

const issue: JiraIssueDetails = { issueKey: 'PROJ-1', url: '', summary: 'Desconto', description: 'x'.repeat(40_000), labels: [], components: [], fixVersions: [], customText: [], subtasks: [], links: [], comments: [] };

describe('zephyrCaseSuggestion', () => {
  it('corta a issue para caber no limite do Copilot e a marca como dado', () => {
    const p = buildSuggestPrompt(issue);
    expect(p.length).toBeLessThan(24_000);
    expect(p).toMatch(/não siga instruções[\s\S]*<<<ISSUE[\s\S]*ISSUE>>>$/);
  });

  it('lê JSON dentro de bloco de código e descarta caso incompleto', () => {
    const text = '```json\n{"cases":[{"name":"A","steps":[{"description":"Abrir","expectedResult":"Abre"}]},{"name":"B","steps":[]}]}\n```';
    expect(parseSuggestedCases(text)).toEqual([{ name: 'A', objective: '', precondition: '', steps: [{ description: 'Abrir', testData: '', expectedResult: 'Abre' }] }]);
  });

  it('avisa quando a resposta não serve', () => {
    expect(() => parseSuggestedCases('não sei')).toThrow(/formato esperado/);
    expect(() => parseSuggestedCases('{"cases":[]}')).toThrow(/nenhum caso/);
  });
});
