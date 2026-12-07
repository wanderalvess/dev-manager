import type { IntegrationTraceStep } from '../../../shared/integrationTypes';
import { unknownStep } from './pdvSyncSteps';
import { asText, col, formatOracleDate, type Row } from './wshMonitorQuery';

/**
 * Evidência do envio de um lote pelo WSH: os itens que o WSH gravou na PCINTEGRACAOCORE com o número do lote.
 * O WSH grava no Oracle da retaguarda. Em cada item, `OBSERVACAO` guarda a resposta do CH (ex.: `[200 OK] {...}`).
 * Lógica pura: a consulta e a classificação ficam separadas para testar sem banco.
 */

/** Limite de itens lidos por lote; acima disso o rastreio mostra o total do que foi lido, sem inventar contagem. */
export const WSH_BATCH_MAX_ROWS = 500;

/**
 * Status da PCINTEGRACAOCORE: 2 integrado e 3 erro são os documentados. O 11 aparece nos envios que o CH aceitou
 * (resposta 200) sem a confirmação final gravada pelo WSH; por isso é `pending`, e não `ok`.
 */
const STATUS_CONFIRMED = '2';
const STATUS_AWAITING = '11';
const STATUS_FAILED = '3';

/** Linhas que o próprio monitor do WSH grava ao consultar ou publicar o status do lote: não são envio de item. */
const MONITOR_ROW = /^(wta-get-status-lote|pdvsync-post-status)/i;

const OBS_READ_CHARS = 400;

/** Consulta dos itens do lote: procura o número no texto da observação e das variáveis, dentro da janela. Só leitura. */
export function buildWshBatchQuery(batchNumber: string, startMs: number, endMs: number): { sql: string; binds: Record<string, string> } {
  const sql =
    'SELECT c.ID, c.STATUS, c.TIPODOCUMENTO, c.IDEXTERNO, c.DATACRIACAO, c.DTULTALTER, ' +
    `DBMS_LOB.SUBSTR(c.OBSERVACAO, ${OBS_READ_CHARS}, 1) AS OBSERVACAO ` +
    'FROM PCINTEGRACAOCORE c ' +
    "WHERE c.DATACRIACAO >= TO_DATE(:inicio, 'YYYY-MM-DD HH24:MI:SS') AND c.DATACRIACAO <= TO_DATE(:fim, 'YYYY-MM-DD HH24:MI:SS') " +
    'AND (DBMS_LOB.INSTR(c.OBSERVACAO, :lote) > 0 OR DBMS_LOB.INSTR(c.VARIAVEIS, :lote) > 0) ' +
    'ORDER BY c.DATACRIACAO';
  return { sql, binds: { lote: batchNumber, inicio: formatOracleDate(startMs), fim: formatOracleDate(endMs) } };
}

/** Resposta do CH que o WSH guardou, reduzida a uma linha para a mensagem do rastreio. */
function chResponse(observacao: string | undefined): string {
  return (observacao ?? '').replace(/\s+/g, ' ').trim().slice(0, 200);
}

/** Itens com resposta 2xx do CH são enviados; a observação vazia de um item integrado não tira a evidência do status. */
function isAcceptedByCh(observacao: string | undefined): boolean {
  return /\[?2\d\d\b/.test(observacao ?? '');
}

/**
 * Converte os itens lidos em um passo do rastreio. `failed` com a resposta do CH quando algum item foi recusado;
 * `pending` quando o CH aceitou mas o WSH não gravou a confirmação; `ok` quando todos foram integrados;
 * `unknown` quando não há item de envio ou o status não é um que o Hub reconhece.
 */
export function sendStepFromItems(rows: Row[], batchNumber: string): IntegrationTraceStep {
  const items = rows
    .map((row) => ({
      status: asText(col(row, 'status')) ?? '',
      observacao: asText(col(row, 'observacao')),
      tipo: asText(col(row, 'tipodocumento')) ?? '',
      externo: asText(col(row, 'idexterno')) ?? ''
    }))
    .filter((item) => !(MONITOR_ROW.test(item.externo) || item.tipo === ''));
  const monitorRows = rows.length - items.length;
  const note = monitorRows > 0 ? ` (${monitorRows} consulta(s) de status do monitor do WSH não contam como envio)` : '';

  if (items.length === 0) {
    return unknownStep('send', `nenhum item de envio do lote ${batchNumber} na PCINTEGRACAOCORE do WSH no período do rastreio${note}.`);
  }

  const failed = items.filter((item) => item.status === STATUS_FAILED);
  const confirmed = items.filter((item) => item.status === STATUS_CONFIRMED && isAcceptedByCh(item.observacao));
  const awaiting = items.filter((item) => item.status === STATUS_AWAITING && isAcceptedByCh(item.observacao));
  const accepted = confirmed.length + awaiting.length;
  const other = items.filter((item) => item.status !== STATUS_FAILED && !confirmed.includes(item) && !awaiting.includes(item));
  const base = { id: 'send' as const, source: 'sql' as const, itemCount: accepted };

  if (failed.length > 0) {
    const first = failed[0];
    return {
      ...base,
      status: 'failed',
      evidence: chResponse(first.observacao),
      message: `${failed.length} de ${items.length} item(ns) recusado(s) pelo CH. Primeiro (${first.tipo}): ${chResponse(first.observacao) || 'sem resposta gravada'}${note}`
    };
  }
  if (other.length > 0) {
    const codes = [...new Set(other.map((item) => item.status || '(vazio)'))].join(', ');
    return { ...base, status: 'unknown', message: `Sem evidência: ${other.length} item(ns) com status ${codes} sem resposta 2xx do CH${note}.` };
  }
  if (awaiting.length > 0) {
    return {
      ...base,
      status: 'pending',
      message: `O CH aceitou ${accepted} de ${items.length} item(ns) (resposta 200), mas o WSH ainda não gravou a confirmação final (status 11)${note}.`
    };
  }
  return {
    ...base,
    status: 'ok',
    message: `${items.length === 1 ? 'O WSH enviou 1 item ao lote' : `O WSH enviou ${items.length} itens ao lote`} e o CH respondeu com sucesso.${note}`
  };
}
