import fs from 'fs';
import type { ZephyrAttachmentReport } from '../../../shared/evidenceZephyrAttachments';
import { describeHtmlPage, isHtmlResponse } from './zephyrHttp';
import { CLIENT_FALLBACK_USER_AGENTS, isClientBlock } from './clientBlock';

export interface ZephyrAttachmentFile {
  /** Nome do anexo no Zephyr. */
  name: string;
  /** Caminho do PNG no disco; `null` quando o nome do arquivo da evidência não é válido. */
  file: string | null;
}

/** Status em que repetir para os outros arquivos só repete o mesmo erro: para de tentar e marca todos. */
const STOP_STATUSES = new Set([401, 403, 404, 405]);
/** Falhas seguidas (de qualquer tipo) a partir das quais o servidor provavelmente não vai aceitar nenhum dos outros. */
const MAX_CONSECUTIVE_FAILURES = 2;
const MISSING_FILE = 'O arquivo do print não está mais na pasta da evidência.';

function describeFailure(status: number): string {
  if (status === 401) return 'O Zephyr recusou o token (HTTP 401).';
  if (status === 403) return 'Sem permissão para anexar na execução (HTTP 403).';
  if (status === 404) return 'Esta versão do Zephyr não tem o endereço de anexo da execução (HTTP 404).';
  if (status === 405) return 'O Zephyr não aceita anexo neste endereço (HTTP 405).';
  if (status === 413) return 'O print passa do tamanho que o Zephyr aceita (HTTP 413).';
  return `O Zephyr respondeu HTTP ${status} ao receber o anexo.`;
}

const readFile = (file: string | null): Buffer | null => {
  try {
    return file ? fs.readFileSync(file) : null;
  } catch {
    return null;
  }
};

const detailOf = async (res: { text?: () => Promise<string> }): Promise<string> => {
  try {
    return ((await res.text?.()) ?? '').slice(0, 2000);
  } catch {
    return '';
  }
};

/**
 * Envia os prints como anexos do resultado (multipart, campo `file`), um de cada vez e lendo cada arquivo só na sua
 * vez: o Jira da TOTVS limita rajadas e uma evidência pode ter dezenas de prints. O resultado já foi gravado antes,
 * então a falha de um anexo é relatada e não desfaz nada. `headers` traz as mesmas credenciais e cabeçalhos de
 * navegador das outras chamadas ao Zephyr; o Content-Type fica por conta do FormData. Quando o servidor recusa o
 * cliente (XSRF/Cloudflare), repete com outro User-Agent e segue com o que passar. Depois de falhas seguidas ou de um
 * erro que não muda (token, permissão, endereço inexistente), para de tentar e marca o resto como não anexado.
 */
export async function uploadZephyrAttachments(opts: {
  fetchImpl: typeof fetch;
  url: string;
  headers: Record<string, string>;
  files: readonly ZephyrAttachmentFile[];
}): Promise<ZephyrAttachmentReport> {
  const report: ZephyrAttachmentReport = { attached: [], failed: [] };
  const agents = [opts.headers['User-Agent'], ...CLIENT_FALLBACK_USER_AGENTS].filter((a): a is string => !!a);
  let agent = 0;
  // Objeto (e não variáveis soltas) porque o estado é alterado dentro de `fail`.
  const state = { streak: 0, stopped: null as string | null };

  const fail = (name: string, error: string, stop: boolean) => {
    report.failed.push({ name, error });
    state.streak++;
    if (stop || state.streak >= MAX_CONSECUTIVE_FAILURES) state.stopped = error;
  };

  for (const item of opts.files) {
    if (state.stopped) {
      report.failed.push({ name: item.name, error: state.stopped });
      continue;
    }
    const data = readFile(item.file);
    if (!data) {
      report.failed.push({ name: item.name, error: MISSING_FILE });
      continue;
    }
    for (;;) {
      try {
        const form = new FormData();
        form.append('file', new Blob([new Uint8Array(data)], { type: 'image/png' }), item.name);
        const headers = { ...opts.headers, 'X-Atlassian-Token': 'no-check', ...(agents[agent] ? { 'User-Agent': agents[agent] } : {}) };
        const res = await opts.fetchImpl(opts.url, { method: 'POST', headers, body: form });
        if (res.ok && isHtmlResponse(res)) {
          fail(item.name, `${await describeHtmlPage(res)} O print não foi confirmado.`, true);
          break;
        }
        if (res.ok) {
          report.attached.push(item.name);
          state.streak = 0;
          break;
        }
        if (isClientBlock(res.status, await detailOf(res)) && agent < agents.length - 1) {
          agent++;
          continue;
        }
        fail(item.name, describeFailure(res.status), STOP_STATUSES.has(res.status));
      } catch (err) {
        fail(item.name, `Não consegui enviar ao Zephyr: ${err instanceof Error ? err.message : String(err)}`, false);
      }
      break;
    }
  }
  return report;
}
