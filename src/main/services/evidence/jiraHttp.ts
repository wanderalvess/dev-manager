import { CLIENT_FALLBACK_USER_AGENTS, isClientBlock } from './clientBlock';

/** User-Agents tentados em ordem; `undefined` = o padrão do Electron (navegador). Os de reserva são os mesmos do Zephyr. */
const JIRA_USER_AGENTS: ReadonlyArray<string | undefined> = [undefined, ...CLIENT_FALLBACK_USER_AGENTS];

/** Cabeçalhos que ajudam a diagnosticar recusas (403/401) sem expor credenciais. */
const JIRA_DIAG_HEADERS = ['content-type', 'server', 'www-authenticate', 'x-seraph-loginreason', 'x-authentication-denied-reason', 'x-ausername', 'x-arequestid', 'x-request-id', 'via'];

/**
 * Lê o corpo de uma resposta de erro do Jira, registra tudo no log do app (status, endereço, cabeçalhos úteis e o
 * corpo cru) e devolve a mensagem curta para a tela. O cabeçalho Authorization nunca é registrado.
 */
async function jiraDetail(
  res: { status?: number; statusText?: string; headers?: { get?: (name: string) => string | null }; text?: () => Promise<string> },
  ctx?: { step: string; url: string; userAgent?: string }
): Promise<string> {
  let raw = '';
  try {
    raw = (await res.text?.()) ?? '';
  } catch {
    raw = '';
  }
  const headers: Record<string, string> = {};
  for (const name of JIRA_DIAG_HEADERS) {
    const v = res.headers?.get?.(name);
    if (v) headers[name] = v;
  }
  console.error(
    `[EvidenceService] Jira recusou a etapa "${ctx?.step ?? '?'}": HTTP ${res.status ?? '?'} ${res.statusText ?? ''} em ${ctx?.url ?? '?'} (User-Agent: ${ctx?.userAgent ?? '?'})`,
    { headers, body: raw.slice(0, 2000) || '(corpo vazio)' }
  );
  try {
    const body = JSON.parse(raw) as { errorMessages?: string[]; errors?: Record<string, string>; message?: string };
    const first = body.errorMessages?.[0] ?? Object.values(body.errors ?? {})[0] ?? body.message ?? '';
    return String(first).replace(/\s+/g, ' ').trim().slice(0, 160);
  } catch {
    // Não é JSON (ex.: página HTML de um proxy/WAF): usa o <title> ou o início do texto.
    const title = /<title[^>]*>([^<]*)<\/title>/i.exec(raw)?.[1] ?? '';
    return (title || raw.replace(/<[^>]*>/g, ' ')).replace(/\s+/g, ' ').trim().slice(0, 160);
  }
}

export class JiraStepError extends Error {
  constructor(
    readonly step: 'attach' | 'comment',
    readonly status: number,
    readonly detail: string,
    readonly file?: string,
    readonly url?: string
  ) {
    super(`HTTP ${status}`);
  }

  describe(alreadyAttached: readonly string[], commentPosted = false): string {
    const where = this.url ? ` Endereço chamado: ${this.url}. Se o seu Jira usa um caminho extra (ex.: /jira), inclua-o na URL base.` : '';
    const why = this.detail ? ` Resposta do Jira: "${this.detail}".` : '';
    if (this.status === 401) return 'O Jira recusou o token (HTTP 401). Confira o token em Configurações › Integrações & Tokens.';
    if (this.step === 'attach') {
      const cause = this.status === 403 || this.status === 404 ? ' Costuma ser anexo desativado no Jira ou falta da permissão "Criar anexos" nessa tarefa.' : '';
      const sent = alreadyAttached.length ? ` Já foram enviados: ${alreadyAttached.join(', ')}.` : '';
      const comment = commentPosted ? ' O comentário está na issue; ao reenviar, só os anexos que faltam são enviados.' : '';
      const state = sent + comment || ' Nada foi publicado ainda; dá para publicar só o comentário.';
      return `O Jira não aceitou o anexo${this.file ? ` ${this.file}` : ''} (HTTP ${this.status}).${cause}${why}${where}${state}`;
    }
    const cause = this.status === 403 || this.status === 404 ? ' Costuma ser falta da permissão "Adicionar comentários" nessa tarefa.' : '';
    const sent = alreadyAttached.length ? ` Os anexos já foram enviados (${alreadyAttached.join(', ')}). Ao tentar de novo, só o que faltou é enviado.` : '';
    return `O Jira não aceitou o comentário (HTTP ${this.status}).${cause}${why}${where}${sent}`;
  }
}

export type JiraSender = (step: 'attach' | 'comment', url: string, build: () => RequestInit, file?: string) => Promise<void>;

/** Envia o pedido; se o Jira (XSRF) ou o Cloudflare recusarem o cliente, repete com o próximo User-Agent (que fica valendo nos pedidos seguintes). */
export function createJiraSender(fetchImpl: typeof fetch, auth: string): JiraSender {
  let uaIndex = 0;
  return async (step, url, build, file) => {
    for (;;) {
      const ua = JIRA_USER_AGENTS[uaIndex];
      const init = build();
      init.headers = { ...(init.headers as Record<string, string>), Authorization: auth, 'X-Atlassian-Token': 'no-check', ...(ua ? { 'User-Agent': ua } : {}) };
      const res = await fetchImpl(url, init);
      if (res.ok) return;
      const detail = await jiraDetail(res, { step, url, userAgent: ua ?? '(padrão do Electron)' });
      if (isClientBlock(res.status, detail) && uaIndex < JIRA_USER_AGENTS.length - 1) {
        uaIndex++;
        continue;
      }
      throw new JiraStepError(step, res.status, detail, file, url);
    }
  };
}
