import { generalizeMessage } from '../../../../shared/testCompleteAnalysis';
import type { TestCompleteError, TestCompleteRun, TestCompleteStatus } from '../../../../shared/testCompleteTypes';

// Mesmos nomes e formato da ferramenta em Python que os QAs usavam, para quem já lê aquele arquivo em outra análise.

const STATUS: Record<TestCompleteStatus, string> = { passed: 'aprovado', warning: 'alerta', failed: 'falha', other: 'outro' };
const MESSAGE_KEY_LENGTH = 100;

/** Como o `str(datetime)` do Python: a fração só aparece quando não é zero, com seis casas. */
function localDateTime(startedAt: number): string {
  const date = new Date(startedAt);
  const two = (value: number) => String(value).padStart(2, '0');
  const day = [date.getFullYear(), two(date.getMonth() + 1), two(date.getDate())].join('-');
  const fraction = date.getMilliseconds() ? `.${String(date.getMilliseconds()).padStart(3, '0')}000` : '';
  return `${day} ${[date.getHours(), date.getMinutes(), date.getSeconds()].map(two).join(':')}${fraction}`;
}

const errorEntry = (error: TestCompleteError) =>
  error.kind === 'divergence'
    ? { tipo: 'divergencia', campo: error.field, esperado: error.expected, gravado: error.actual, mensagem: error.message }
    : { tipo: 'outro', campo: null, mensagem: error.message, chave: generalizeMessage(error.message).slice(0, MESSAGE_KEY_LENGTH) };

export function renderReportJson(runs: readonly TestCompleteRun[]): string {
  const entries = runs.map((run) => ({
    arquivo: run.fileName,
    suite: run.suite,
    maquina: run.machine,
    usuario: run.user,
    versao_testcomplete: run.testCompleteVersion,
    inicio: run.startedAt === null ? null : localDateTime(run.startedAt),
    duracao_min: run.durationMinutes,
    erros_no_log: run.errorMessages,
    cenarios_sem_detalhe: run.scenariosWithoutDetail,
    cenarios: run.scenarios.map((s) => ({ nome: s.name, areas: s.areas, status: STATUS[s.status], erros: s.errors.map(errorEntry) }))
  }));
  return `${JSON.stringify(entries, null, 1)}\n`;
}
