import { analyzeFailureCauses, areaName, countByStatus, failedScenarios, findConcentration, groupByArea, type TestCompleteCounts } from '../../../../shared/testCompleteAnalysis';
import { compareRuns, distinctSuites } from '../../../../shared/testCompleteCompare';
import { describeConcentration, divergenceText, failureReason, formatDuration, formatPercent, formatStart, plural, STATUS_LABEL } from '../../../../shared/testCompleteText';
import type { TestCompleteRun, TestCompleteScenario } from '../../../../shared/testCompleteTypes';

export interface ReportColumn {
  title: string;
  numeric?: boolean;
  /** Data e nomes curtos: não quebram no meio. */
  short?: boolean;
}

/** O conteúdo do relatório, sem formato: HTML e Markdown mostram os mesmos blocos. Quebra de linha na célula é `\n`. */
export type ReportBlock =
  | { kind: 'section'; title: string }
  | { kind: 'subsection'; title: string }
  | { kind: 'text'; text: string }
  | { kind: 'list'; items: string[] }
  /** `counts` acompanha as linhas e vira a barra de resultado no HTML; no Markdown os números já estão nas colunas. */
  | { kind: 'table'; columns: ReportColumn[]; rows: string[][]; counts?: TestCompleteCounts[] };

export interface TestCompleteReport {
  title: string;
  blocks: ReportBlock[];
}

const EXAMPLES_PER_FIELD = 3;
const text = (title: string): ReportColumn => ({ title });
const short = (title: string): ReportColumn => ({ title, short: true });
const number = (title: string): ReportColumn => ({ title, numeric: true });
const areaPath = (areas: readonly string[]) => areas.join(' › ');
const day = (run: TestCompleteRun) => formatStart(run.startedAt, false);

function overview(runs: readonly TestCompleteRun[]): ReportBlock[] {
  const counts = runs.map((run) => countByStatus(run.scenarios));
  return [
    { kind: 'section', title: 'Visão geral' },
    {
      kind: 'table',
      columns: [short('Início'), number('Aprovação'), number('Cenários'), number('Aprovados'), number('Alertas'), number('Falhas'), number('Mensagens de erro'), number('Duração'), short('Máquina'), short('Usuário'), text('Arquivo')],
      rows: runs.map((run, i) => [
        formatStart(run.startedAt),
        formatPercent(counts[i].passed, counts[i].total),
        ...[counts[i].total, counts[i].passed, counts[i].warning, counts[i].failed].map(String),
        String(run.errorMessages ?? '-'),
        formatDuration(run.durationMinutes),
        run.machine || '-',
        run.user || '-',
        run.fileName
      ]),
      counts
    },
    { kind: 'text', text: 'Conta os cenários com log de teste próprio. O TestComplete informa um número maior porque também conta os grupos.' },
    ...runs
      .filter((run) => run.scenariosWithoutDetail > 0)
      .map((run): ReportBlock => ({
        kind: 'text',
        text: `Atenção: em ${run.fileName}, ${plural(run.scenariosWithoutDetail, 'cenário veio', 'cenários vieram')} sem o detalhe. A causa da falha deles não aparece.`
      }))
  ];
}

function areas(run: TestCompleteRun, levels: number): ReportBlock[] {
  const list = groupByArea(run.scenarios, levels);
  return [
    { kind: 'section', title: `Resultado por área (execução de ${day(run)})` },
    {
      kind: 'table',
      columns: [text('Área'), number('Aprovação'), number('Cenários'), number('Aprovados'), number('Alertas'), number('Falhas')],
      rows: list.map(({ name, counts: c }) => [name, formatPercent(c.passed, c.total), ...[c.total, c.passed, c.warning, c.failed].map(String)]),
      counts: list.map((area) => area.counts)
    }
  ];
}

function causes(run: TestCompleteRun, levels: number): ReportBlock[] {
  const found = analyzeFailureCauses(run);
  if (found.failures === 0) return [{ kind: 'section', title: 'Falhas' }, { kind: 'text', text: `Nenhuma falha na execução de ${day(run)}.` }];
  const blocks: ReportBlock[] = [
    { kind: 'section', title: 'Onde está a concentração' },
    { kind: 'list', items: describeConcentration(findConcentration(run, levels)).map((item) => `${item.value} ${item.title}. ${item.detail}`) },
    { kind: 'section', title: `Causas das falhas (execução de ${day(run)})` },
    {
      kind: 'text',
      text: `${found.reachedValidation} de ${plural(found.failures, 'falha chegou', 'falhas chegaram')} à validação e ${found.reachedValidation === 1 ? 'achou' : 'acharam'} no banco um valor diferente do esperado. Um cenário pode aparecer em mais de um campo.`
    }
  ];
  if (found.fields.length > 0) {
    blocks.push(
      { kind: 'subsection', title: 'Campos com valor divergente' },
      {
        kind: 'table',
        columns: [text('Campo'), number('Cenários'), number('Ocorrências'), text('Exemplos (esperado → gravado)')],
        rows: found.fields.map((f) => [f.field, String(f.scenarios), String(f.occurrences), f.examples.slice(0, EXAMPLES_PER_FIELD).map(divergenceText).join('\n')])
      }
    );
  }
  if (found.otherErrors.length > 0) {
    blocks.push(
      { kind: 'subsection', title: 'Outros erros (tela, objeto, script)' },
      { kind: 'text', text: 'Números trocados por #, para juntar o mesmo erro em objetos diferentes.' },
      { kind: 'table', columns: [text('Mensagem'), number('Cenários')], rows: found.otherErrors.map((e) => [e.message || '(sem mensagem)', String(e.scenarios)]) }
    );
  }
  blocks.push(
    { kind: 'subsection', title: 'Combinações de campos por cenário' },
    { kind: 'text', text: 'Quantos cenários falham só por aquele conjunto de campos. Resolver as primeiras linhas libera mais cenários.' },
    {
      kind: 'table',
      columns: [text('Campos divergentes'), number('Cenários'), number('Acumulado')],
      rows: found.combinations.map((c) => [c.fields.join(', ') || 'Sem divergência de valor', String(c.scenarios), formatPercent(c.accumulated, 1)])
    }
  );
  return blocks;
}

const scenarioTable = (first: string, list: readonly TestCompleteScenario[]): ReportBlock => ({
  kind: 'table',
  columns: [text(first), text('Área'), text('Resultado')],
  rows: list.map((s) => [s.name, areaPath(s.areas), STATUS_LABEL[s.status]])
});

function changes(previous: TestCompleteRun, current: TestCompleteRun): ReportBlock[] {
  const diff = compareRuns(previous, current);
  const count = (status: string) => diff.changed.filter((c) => c.after === status).length;
  const blocks: ReportBlock[] = [
    { kind: 'subsection', title: `${formatStart(previous.startedAt)} → ${formatStart(current.startedAt)}` },
    {
      kind: 'list',
      items: [
        `Passaram a falhar: ${count('failed')}`,
        `Passaram a aprovar: ${count('passed')}`,
        `Passaram a alerta: ${count('warning')}`,
        ...(count('other') > 0 ? [`Com status desconhecido: ${count('other')}`] : []),
        `Sem mudança: ${diff.sameResult}`,
        `Novos: ${diff.added.length}`,
        `Retirados: ${diff.removed.length}`,
        ...(diff.newFields.length > 0 ? [`Campos que passaram a divergir: ${diff.newFields.join(', ')}`] : []),
        ...(diff.goneFields.length > 0 ? [`Campos que deixaram de divergir: ${diff.goneFields.join(', ')}`] : [])
      ]
    }
  ];
  if (diff.changed.length > 0) {
    blocks.push({
      kind: 'table',
      columns: [text('Cenário'), text('Área'), text('Antes'), text('Depois')],
      rows: [...diff.changed]
        .sort((a, b) => Number(b.after === 'failed') - Number(a.after === 'failed'))
        .map((c) => [c.name, areaPath(c.areas), STATUS_LABEL[c.before], STATUS_LABEL[c.after]])
    });
  }
  if (diff.added.length > 0) blocks.push(scenarioTable('Cenário novo', diff.added));
  if (diff.removed.length > 0) blocks.push(scenarioTable('Cenário retirado', diff.removed));
  if (diff.ambiguous.length > 0) {
    blocks.push(
      { kind: 'text', text: 'Nomes repetidos na mesma área não foram comparados: não dá para saber qual cenário virou qual.' },
      { kind: 'table', columns: [text('Nome repetido'), text('Área')], rows: diff.ambiguous.map((a) => [a.name, areaPath(a.areas)]) }
    );
  }
  return blocks;
}

function failures(run: TestCompleteRun, levels: number): ReportBlock[] {
  const list = failedScenarios(run);
  if (list.length === 0) return [];
  return [
    { kind: 'section', title: `Cenários com falha (execução de ${day(run)})` },
    {
      kind: 'table',
      columns: [text('Área'), text('Cenário'), text('Campos divergentes'), text('Esperado → gravado, ou primeiro erro')],
      rows: list.map((scenario) => {
        const { fields, details } = failureReason(scenario);
        return [areaName(scenario, levels), scenario.name, fields.join(', ') || '-', details.join('\n')];
      })
    }
  ];
}

/** `runs` vem da execução mais antiga para a mais nova; as causas e a lista de falhas são da última. */
export function buildTestCompleteReport(runs: readonly TestCompleteRun[], levels: number, generatedAt: Date): TestCompleteReport {
  const last = runs[runs.length - 1];
  const suites = distinctSuites(runs);
  const intro: ReportBlock[] = [
    { kind: 'text', text: `Gerado em ${formatStart(generatedAt.getTime())} pelo Hub Manager, a partir de ${plural(runs.length, 'log', 'logs')} do TestComplete.` }
  ];
  if (suites.length > 1) {
    intro.push({ kind: 'text', text: `Atenção: os logs são de suítes diferentes (${suites.join(', ')}). A comparação entre elas pode não fazer sentido.` });
  }
  const pairs = runs.slice(1).flatMap((run, i) => changes(runs[i], run));
  return {
    title: `${runs.length > 1 ? 'Comparação de execuções' : 'Execução'}: ${last.suite || 'suíte sem nome'}`,
    blocks: [
      ...intro,
      ...overview(runs),
      ...(last.scenarios.length > 0
        ? [...areas(last, levels), ...causes(last, levels)]
        : [{ kind: 'text', text: `A execução de ${day(last)} não traz nenhum cenário com log de teste próprio.` } as const]),
      ...(pairs.length > 0 ? [{ kind: 'section', title: 'O que mudou entre as execuções' } as const, ...pairs] : []),
      ...failures(last, levels)
    ]
  };
}
