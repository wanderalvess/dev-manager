import { describe, it, expect } from 'vitest';
import {
  calculateQualityMetrics,
  filterValidationItems,
  generateQualityMarkdownReport,
  getDefaultValidationItems,
  QualityValidationItem
} from './qualityPageUtils';

describe('qualityPageUtils', () => {
  it('retorna métricas zeradas quando a lista de itens é vazia', () => {
    const metrics = calculateQualityMetrics([]);
    expect(metrics.total).toBe(0);
    expect(metrics.passed).toBe(0);
    expect(metrics.passRate).toBeNull();
    expect(metrics.progress).toBe(0);
    expect(metrics.readinessScore).toBe(0);
  });

  it('calcula a nota de prontidão ponderando aprovados, em teste, falhas e bloqueios', () => {
    const mk = (status: QualityValidationItem['status']): QualityValidationItem => ({
      id: status,
      title: status,
      category: 'api',
      status,
      targetName: 'X'
    });
    // (2*100 + 1*40 - 1*50) / 4 = 47.5 -> 48
    const mixed = calculateQualityMetrics([mk('passed'), mk('passed'), mk('in_progress'), mk('failed')]);
    expect(mixed.readinessScore).toBe(48);
    // falhas e bloqueios nunca elevam a nota: piso em 0
    expect(calculateQualityMetrics([mk('failed'), mk('blocked')]).readinessScore).toBe(0);
    // uma falha derruba a nota em relação à mesma matriz sem ela
    const withoutFail = calculateQualityMetrics([mk('passed'), mk('passed')]).readinessScore;
    const withFail = calculateQualityMetrics([mk('passed'), mk('failed')]).readinessScore;
    expect(withoutFail).toBe(100);
    expect(withFail).toBe(25);
    // bloqueio pesa menos que falha: (100 - 30) / 2 = 35
    expect(calculateQualityMetrics([mk('passed'), mk('blocked')]).readinessScore).toBe(35);
  });

  it('calcula métricas de qualidade corretamente com itens variados', () => {
    const items: QualityValidationItem[] = [
      { id: '1', title: 'Teste 1', category: 'routine', status: 'passed', targetName: 'Rotina A' },
      { id: '2', title: 'Teste 2', category: 'routine', status: 'passed', targetName: 'Rotina B' },
      { id: '3', title: 'Teste 3', category: 'service', status: 'in_progress', targetName: 'Karaf' },
      { id: '4', title: 'Teste 4', category: 'api', status: 'failed', targetName: 'API' }
    ];

    const metrics = calculateQualityMetrics(items);
    expect(metrics.total).toBe(4);
    expect(metrics.passed).toBe(2);
    expect(metrics.inProgress).toBe(1);
    expect(metrics.failed).toBe(1);
    expect(metrics.passRate).toBe(67); // 2 aprovados de 3 executados
    expect(metrics.progress).toBe(75); // 3 executados de 4
    expect(metrics.readinessScore).toBeGreaterThan(0);
  });

  it('separa progresso de sucesso: 5 falhas em 10 dá 50% concluído e 0% de sucesso', () => {
    const items = Array.from({ length: 10 }, (_, i): QualityValidationItem => ({
      id: String(i),
      title: 'T',
      category: 'api',
      status: i < 5 ? 'failed' : 'pending',
      targetName: 'X'
    }));
    expect(calculateQualityMetrics(items)).toMatchObject({ executed: 5, progress: 50, passRate: 0 });
  });

  it('filtra itens por busca, status e categoria', () => {
    const items = getDefaultValidationItems();

    // Filtro por categoria
    const routinesOnly = filterValidationItems(items, '', 'all', 'routine');
    expect(routinesOnly.every((i) => i.category === 'routine')).toBe(true);

    // Filtro por status
    const passedOnly = filterValidationItems(items, '', 'passed', 'all');
    expect(passedOnly.every((i) => i.status === 'passed')).toBe(true);

    // Filtro por busca textual
    const searched = filterValidationItems(items, 'Karaf', 'all', 'all');
    expect(searched.length).toBeGreaterThan(0);
    expect(searched[0].targetName).toContain('Karaf');
  });

  it('gera relatório de homologação estruturado em Markdown', () => {
    const items = getDefaultValidationItems();
    const metrics = calculateQualityMetrics(items);
    const report = generateQualityMarkdownReport({
      releaseVersion: 'v1.24.0',
      metrics,
      items
    });

    expect(report).toContain('Relatório de Homologação e Qualidade (QA)');
    expect(report).toContain('v1.24.0');
    expect(report).toContain('**Taxa de Sucesso:** - (0/0 aprovados)');
    expect(report).toContain('Matriz de Validação');
    expect(report).toContain('| Cenário | Alvo | Categoria | Status | Notas |\n| :--- | :--- | :--- | :--- | :--- |');
    expect(report).not.toMatch(/\p{Extended_Pictographic}/u);
  });

  it('mantém Responsável e Versão testada no relatório quando um cenário antigo tem valor', () => {
    const [first, second] = getDefaultValidationItems();
    const items = [{ ...first, testerName: 'Ana', testedVersion: '1.0' }, second];
    const report = generateQualityMarkdownReport({ releaseVersion: '', metrics: calculateQualityMetrics(items), items });
    expect(report).toContain('| Status | Responsável | Versão testada | Notas |');
    expect(report).toContain('| Pendente | Ana | 1.0 |');
    expect(report).toContain('| Pendente | - | - |');
  });
});
