import { describe, it, expect } from 'vitest';
import { buildScenarioSummaryTable, readJsonPath } from './scenarioSummaryTable';
import type { ApiScenarioRunResult } from './apiScenarioTypes';

const run = (name: string, status: number, body: unknown, rules: Array<[string, boolean, string]>): ApiScenarioRunResult =>
  ({
    scenarioName: name,
    success: rules.every(([, passed]) => passed),
    response: { status, durationMs: 1, headers: {}, body: JSON.stringify(body), isJson: true },
    rules: rules.map(([label, passed, actual]) => ({ ruleId: label, label, passed, expected: '', actual }))
  }) as unknown as ApiScenarioRunResult;

describe('scenarioSummaryTable', () => {
  it('lê caminho com índice', () => {
    expect(readJsonPath({ a: [{ b: 7 }] }, 'a[0].b')).toBe(7);
    expect(readJsonPath({ a: 1 }, 'a.b.c')).toBeUndefined();
  });

  it('monta uma linha por cenário com colunas de JSON e de regra', () => {
    const table = buildScenarioSummaryTable(
      [
        run('Cenário 1 - N com lote', 200, { data: { numped: 1003906 } }, [['Status igual a 200', true, '200'], ['NUMLOTE da PCPEDI', true, 'PR20LT1']]),
        run('Cenário 2 - N sem lote', 400, { success: false }, [['Status igual a 400', true, '400']])
      ],
      [{ label: 'Pedido', path: 'data.numped' }, { label: 'NUMLOTE', path: 'rule:numlote' }]
    );
    const lines = table.split('\n');
    expect(lines[0]).toMatch(/^\| # \| Cenário .*\| HTTP \| Regras \| Pedido +\| NUMLOTE \| Veredito \|$/);
    expect(lines[2]).toContain('| 1003906 |');
    expect(lines[2]).toContain('PR20LT1');
    expect(lines[2]).toContain('2/2');
    expect(lines[3]).toContain('| -       |');
    expect(lines[3]).toContain('Passou');
    expect(new Set(lines.map((l) => l.length)).size).toBe(1);
  });

  it('marca falha e cenário sem resposta', () => {
    const failed = { ...run('X', 0, {}, [['Status igual a 200', false, '0']]), response: undefined };
    expect(buildScenarioSummaryTable([failed])).toContain('| sem resposta | 0/1    | Falhou   |');
  });
});
