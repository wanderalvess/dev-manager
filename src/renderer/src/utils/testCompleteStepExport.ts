// Conteúdo exportado do passo a passo do TestComplete: os mesmos passos e frases da tela, sem formato.
import type { TestCompleteScenarioDetail } from '../../../shared/testCompleteProjectTypes';
import type { ReportBlock, TestCompleteReport } from '../../../shared/testCompleteReportTypes';
import type { TestCompleteStepNotice } from '../../../shared/testCompleteStepTypes';
import { plural } from '../../../shared/testCompleteText';
import { showUnknowns } from '../../../shared/testCompleteUnknown';
import { scenarioParts } from './testCompleteStepParts';
import { conditionText, describeAction, fillText, suggestFieldName } from './testCompleteStepText';
import type { StepLine, StepTextOptions } from './testCompleteStepText';
import { expectedView, formatSql, groupRepeated } from './testCompleteStepView';
import type { StepGroup } from './testCompleteStepView';

export const NOTICE_LABELS: Record<TestCompleteStepNotice['kind'], string> = {
  unread: 'Trecho não lido',
  assumed: 'Um valor depende desta condição, e valeu o primeiro caminho',
  repeated: 'Repete na automação, e aqui aparece uma vez só',
  limit: 'O cenário passou do limite de leitura, e o resto ficou de fora',
  sheet: 'Planilha com problema'
};

export interface StepExportItem {
  name: string;
  detail: TestCompleteScenarioDetail | null;
  error: string | null;
}

export interface StepExportOptions extends StepTextOptions {
  /** Inclui procedimento, arquivo e linha de cada passo. */
  technical: boolean;
}

const text = (value: string): ReportBlock => ({ kind: 'text', text: value });
const columns = (titles: string[]) => titles.map((title) => ({ title }));

const notices = (list: TestCompleteStepNotice[]): ReportBlock[] =>
  list.length === 0
    ? []
    : [{ kind: 'list', items: list.map((n) => `${NOTICE_LABELS[n.kind]}: ${showUnknowns(n.text)} (${n.file}, linha ${n.line})`) }];

function sentence({ pieces, condition }: StepLine): string {
  const words = pieces.map((p) => {
    if (typeof p === 'string') return p;
    if ('key' in p) return p.key;
    if ('value' in p) return p.value;
    return p.technical ? `${p.field} (${p.technical})` : p.field;
  });
  return `${words.join('')}${condition ? ` (${condition})` : ''}`;
}

function queries(group: StepGroup, detail: TestCompleteScenarioDetail, values: ReadonlyMap<string, string>): ReportBlock[] {
  return group.step.queries.flatMap((query): ReportBlock[] => {
    const connection = detail.connections.find((c) => c.name.toLowerCase() === query.connection.toLowerCase());
    const where = connection?.database ? ` (${connection.database}${connection.user ? `, usuário ${connection.user}` : ''})` : '';
    const condition = conditionText(query.conditions);
    const bank = text(`Banco: ${query.connection}${where}${condition ? ` (${condition})` : ''}`);
    const sql = formatSql(fillText(query.sql, values));
    if (!query.changesData) return [bank, { kind: 'code', title: 'Consulta', code: sql }];
    const before: ReportBlock = query.previewSql
      ? { kind: 'code', title: 'Confira antes e anote o resultado', code: formatSql(fillText(query.previewSql, values)) }
      : text('Não há como montar o SELECT do valor atual deste comando. Anote-o antes de rodar.');
    return [bank, before, { kind: 'code', title: 'Comando que a automação executa', code: sql }];
  });
}

function expected(group: StepGroup, values: ReadonlyMap<string, string>): ReportBlock[] {
  return group.step.expected.flatMap((table): ReportBlock[] => {
    const source = `${table.file}, aba ${table.sheet}`;
    if (table.problem) return [text(`Valores esperados não encontrados (${source}): ${table.problem}.`)];
    const view = expectedView(table, values);
    const zeros = view.zeros.map((z) => `${z.column} = ${z.value || 'vazio'}`).join(', ');
    return [
      text(`Valores esperados (${source})`),
      { kind: 'table', columns: columns(view.columns), rows: view.rows },
      ...(zeros ? [text(`Zerados ou vazios: ${zeros}`)] : [])
    ];
  });
}

function step(group: StepGroup, detail: TestCompleteScenarioDetail, options: StepExportOptions): ReportBlock[] {
  const { step: first, last, count, varying, rows } = group;
  const number = last === first.number ? `${first.number}` : `${first.number}-${last}`;
  const title = suggestFieldName(first.procedure) ?? first.procedure;
  const lines = first.actions.map((action, i) => sentence(describeAction(action, options, varying.includes(i))));
  const args = first.args.map((a) => `${a.name}: ${showUnknowns(a.value)}`).join(', ');
  return [
    { kind: 'step', title: `${number}. ${title}${count > 1 ? ` (${plural(count, 'vez', 'vezes')})` : ''}` },
    ...(lines.length ? [{ kind: 'list', items: lines } as ReportBlock] : []),
    ...(rows.length
      ? [{ kind: 'table', columns: columns(['Item', ...group.columns]), rows: rows.map((row, r) => [String(r + 1), ...row]) } as ReportBlock]
      : []),
    ...queries(group, detail, options.values),
    ...expected(group, options.values),
    ...notices(first.notices),
    ...(options.technical ? [text(`${first.unit}.${first.procedure}(${args}) · ${first.file}, linha ${first.line}`)] : [])
  ];
}

function scenario({ name, detail, error }: StepExportItem, options: StepExportOptions, order: string): ReportBlock[] {
  const title: ReportBlock = { kind: 'section', title: `${order}${detail?.scenario.name ?? name}` };
  if (!detail) return [title, text(error ?? 'Este cenário não pôde ser lido.')];
  const parts = scenarioParts(detail.result.steps);
  return [
    title,
    text(`${[detail.routine, ...detail.scenario.folders].join(' › ')} · ${plural(detail.result.steps.length, 'passo', 'passos')}`),
    ...notices(detail.result.notices),
    ...parts.flatMap(({ part, title: partTitle, hint, steps }, i): ReportBlock[] => [
      { kind: 'subsection', title: part === null ? partTitle : `${i + 1}. ${partTitle}` },
      text(hint),
      ...groupRepeated(steps, options).flatMap((group) => step(group, detail, options))
    ])
  ];
}

export function buildStepReport(items: readonly StepExportItem[], options: StepExportOptions, when: Date): TestCompleteReport {
  const route = items.length > 1;
  const title = route ? `Roteiro de ${items.length} cenários` : `Passo a passo: ${items[0]?.detail?.scenario.name ?? items[0]?.name ?? ''}`;
  return {
    title,
    blocks: [
      text(`Gerado pelo Hub Manager em ${when.toLocaleString('pt-BR')}. Os comandos que alteram o banco são só para copiar.`),
      ...items.flatMap((item, i) => scenario(item, options, route ? `${i + 1}º · ` : ''))
    ]
  };
}
