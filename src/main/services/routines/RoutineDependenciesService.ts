import type {
  RoutineRequirement,
  RoutineRequirementsResult,
  WtaMigration,
  WtaMigrationsSearchResult,
  WtaMigrationsUpdateResult
} from '../../../shared/types';
import { isWtaRequirement } from '../../../shared/routineRequirements';
import {
  MIGRATIONS_PAGE_SIZE,
  compareWtaVersions,
  describeUpdateFailure,
  isMigrationPending,
  isValidMigrationName,
  parseMigrationQuery,
  toMigrationPayload
} from '../../../shared/routineDependencies';
import { isSafeUrl } from '../../utils/security';

/** O que o serviço precisa do WTA: endereço, o token salvo e como refazer o login. */
export interface WtaAccess {
  getWtaUrl(): string | undefined;
  getAuthToken(): string | undefined;
  /** Refaz o login no WTA e devolve o token novo (ou null se não conseguiu). */
  login(): Promise<string | null>;
}

const DEFAULT_WTA_URL = 'http://localhost:8889';
const MIGRATIONS_SEARCH = '/winthor/ferramenta/servidor/v1/migrations/search';
const DATABASE_UPDATE = '/winthor/ferramenta/servidor/v1/database/update?versao-winthor=Latest';
const SEARCH_TIMEOUT_MS = 60_000;
/** Alterar uma tabela grande (ex.: PCMOV) demora bem mais do que uma consulta. */
const UPDATE_TIMEOUT_MS = 10 * 60_000;
/** Entre as conferências da versão, quando a conexão caiu antes de o WTA terminar */
const RECHECK_MS = 10_000;
/** Teto de páginas ao procurar o nome exato: a busca do WTA é por trecho e pode devolver muitos parecidos. */
const MAX_EXACT_PAGES = 40;
const MAX_UPDATE = 500;
/** A conferência roda antes de abrir a rotina: não pode segurar a abertura se o WTA travar. */
const CHECK_TIMEOUT_MS = 15_000;
const CHECK_PARALLEL = 4;

/** O WTA respondeu, mas recusou a consulta (diferente de estar fora do ar). */
class WtaRefusedError extends Error {}

const sameName = (a: string | undefined, b: string) => a?.toUpperCase() === b.toUpperCase();
const errorText = (err: unknown) => (err as Error)?.message || 'erro de conexão';
const causeCode = (err: unknown) => (err as { cause?: { code?: string } })?.cause?.code;
/** O `fetch` do Node desiste aos 5 min sem resposta, antes do nosso limite; o WTA segue atualizando. */
const gaveUpWaiting = (err: unknown) => causeCode(err) === 'UND_ERR_HEADERS_TIMEOUT';
const wait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

/**
 * Objetos de banco (migrations) do WTA, os mesmos da rotina 814. O aviso "É necessário atualizar as rotinas abaixo"
 * (PCINF000) aparece quando a rotina aberta exige uma versão maior do que a instalada no banco; aqui eles são
 * consultados e atualizados.
 */
export class RoutineDependenciesService {
  constructor(
    private readonly wta: WtaAccess,
    private readonly fetchFn: typeof fetch = fetch,
    private readonly recheckMs = RECHECK_MS
  ) {}

  /** Chamada autenticada ao WTA (cookie suukie + Bearer); em 401/403 refaz o login uma vez e repete. */
  private async wtaFetch(path: string, init: { method?: string; body?: unknown; timeoutMs?: number } = {}): Promise<Response> {
    const base = (this.wta.getWtaUrl() || DEFAULT_WTA_URL).trim().replace(/\/+$/, '');
    if (!isSafeUrl(base)) throw new Error('URL do WTA inválida ou insegura. Confira em Configurações.');

    const call = (token?: string | null) => {
      const headers: Record<string, string> = { Accept: 'application/json' };
      if (init.body !== undefined) headers['Content-Type'] = 'application/json';
      const clean = token?.trim().replace(/^suukie=/, '');
      if (clean) {
        headers['Cookie'] = `suukie=${clean}`;
        headers['Authorization'] = `Bearer ${clean}`;
      }
      return this.fetchFn(`${base}${path}`, {
        method: init.method || 'GET',
        headers,
        body: init.body !== undefined ? JSON.stringify(init.body) : undefined,
        signal: AbortSignal.timeout(init.timeoutMs ?? SEARCH_TIMEOUT_MS)
      });
    };

    let res = await call(this.wta.getAuthToken());
    if (res.status === 401 || res.status === 403) {
      const fresh = await this.wta.login();
      if (fresh) res = await call(fresh);
    }
    return res;
  }

  private async fetchPage(nome: string, page: number, timeoutMs?: number): Promise<WtaMigration[]> {
    const res = await this.wtaFetch(
      `${MIGRATIONS_SEARCH}?versao-winthor=Latest&nome=${encodeURIComponent(nome)}&page=${page}&size=${MIGRATIONS_PAGE_SIZE}`,
      { timeoutMs }
    );
    if (!res.ok) {
      const hint = res.status === 401 || res.status === 403 ? ' Confira login e senha do WTA em Configurações.' : '';
      throw new WtaRefusedError(`WTA recusou a consulta (HTTP ${res.status}).${hint}`);
    }
    const data: unknown = await res.json().catch(() => null);
    if (!Array.isArray(data)) throw new WtaRefusedError('O WTA respondeu num formato inesperado. Confira a URL do WTA em Configurações.');
    return data as WtaMigration[];
  }

  /** Procura o nome exato, página a página. */
  private async findExact(nome: string, timeoutMs?: number): Promise<WtaMigration | undefined> {
    for (let page = 0; page < MAX_EXACT_PAGES; page++) {
      const rows = await this.fetchPage(nome, page, timeoutMs);
      const exact = rows.find((m) => sameName(m.nome, nome));
      if (exact || rows.length < MIGRATIONS_PAGE_SIZE) return exact;
    }
    return undefined;
  }

  /**
   * A conexão caiu depois do pedido: só a versão no banco diz se ele terminou. Quando foi a espera que estourou, acompanha
   * até o limite; numa queda de verdade, confere uma vez.
   */
  private async updatedAfterDrop(nome: string, err: unknown, deadline: number): Promise<WtaMigration | undefined> {
    for (;;) {
      const row = await this.findExact(nome).catch(() => undefined);
      if (row && !isMigrationPending(row)) return row;
      if (!gaveUpWaiting(err) || Date.now() + this.recheckMs > deadline) return undefined;
      await wait(this.recheckMs);
    }
  }

  /** Uma página dos objetos do WTA. Aceita vários nomes (vírgula, espaço ou linha); vazio lista todos. */
  async search(query: string, page = 0): Promise<WtaMigrationsSearchResult> {
    const safePage = Number.isInteger(page) && page >= 0 ? page : 0;
    const terms = parseMigrationQuery(query);
    const found = new Map<string, WtaMigration>();
    let hasMore = false;
    try {
      for (const term of terms.length ? terms : ['']) {
        const rows = await this.fetchPage(term, safePage);
        if (rows.length >= MIGRATIONS_PAGE_SIZE) hasMore = true;
        for (const m of rows) if (m?.nome && !found.has(m.nome)) found.set(m.nome, m);
      }
    } catch (err) {
      const message =
        err instanceof WtaRefusedError ? err.message : `WTA inacessível: ${errorText(err)}. Inicie o WTA (no Ambiente Dev) e clique em Reconsultar.`;
      return { success: false, items: [], page: safePage, hasMore: false, message };
    }
    // Nome exato primeiro: buscar PCMOV também traz PCMOVCOMPLE e outros
    const isExact = (m: WtaMigration) => terms.some((t) => sameName(m.nome, t));
    const items = [...found.values()];
    return { success: true, items: [...items.filter(isExact), ...items.filter((m) => !isExact(m))], page: safePage, hasMore };
  }

  /** Compara o que a rotina exige (o `.DEP`) com o que está no banco, como o PCINF000 faz ao abrir. Só consulta. */
  async checkRequirements(requirements: RoutineRequirement[]): Promise<RoutineRequirementsResult> {
    const wanted = requirements.filter(isWtaRequirement);
    const legacy = requirements.filter((r) => !isWtaRequirement(r));
    const found: (WtaMigration | undefined)[] = new Array(wanted.length);
    let next = 0;
    const worker = async () => {
      while (next < wanted.length) {
        const i = next++;
        found[i] = await this.findExact(wanted[i].alvo, CHECK_TIMEOUT_MS);
      }
    };
    try {
      // O primeiro sozinho: um token vencido refaz o login uma vez só, e o WTA fora do ar falha logo
      if (wanted.length) found[next++] = await this.findExact(wanted[0].alvo, CHECK_TIMEOUT_MS);
      await Promise.all(Array.from({ length: CHECK_PARALLEL }, worker));
    } catch (err) {
      next = wanted.length;
      const message = err instanceof WtaRefusedError ? err.message : `WTA inacessível: ${errorText(err)}.`;
      return { status: 'error', pending: [], okCount: 0, legacy, message };
    }
    const pending = wanted
      .map((requirement, i) => ({ requirement, migration: found[i] }))
      .filter(({ requirement, migration }) => !migration || compareWtaVersions(migration.versaoAtual ?? '', requirement.versao) < 0);
    return { status: 'checked', pending, okCount: wanted.length - pending.length, legacy };
  }

  /**
   * Atualiza no banco, um a um, os objetos escolhidos. O corpo enviado é o que o WTA devolve agora, não o que a tela
   * mandou, e a versão é conferida depois (o WTA responde 200 sem corpo). A tela confirma antes de chamar.
   */
  async update(nomes: string[]): Promise<WtaMigrationsUpdateResult> {
    const names = Array.isArray(nomes) ? [...new Set(nomes.filter(isValidMigrationName))] : [];
    if (names.length === 0 || names.length > MAX_UPDATE) {
      const message = names.length ? `Escolha no máximo ${MAX_UPDATE} objetos por vez.` : 'Nenhum objeto válido para atualizar.';
      return { success: false, updated: [], failed: [], items: [], message };
    }

    const updated: string[] = [];
    const failed: { nome: string; error: string }[] = [];
    const items: WtaMigration[] = [];
    for (const nome of names) {
      try {
        const current = await this.findExact(nome);
        if (!current) {
          failed.push({ nome, error: 'não encontrado no WTA' });
          continue;
        }
        if (!isMigrationPending(current)) {
          items.push(current);
          continue;
        }
        if (!current.updatable) {
          failed.push({ nome, error: 'o WTA não permite atualizar este objeto' });
          continue;
        }
        const deadline = Date.now() + UPDATE_TIMEOUT_MS;
        let res: Response;
        try {
          res = await this.wtaFetch(DATABASE_UPDATE, {
            method: 'POST',
            // Lista de um item, como a própria 814 envia: com o objeto solto o WTA responde 400
            body: [toMigrationPayload(current as WtaMigration & Record<string, unknown>)],
            timeoutMs: UPDATE_TIMEOUT_MS
          });
        } catch (err) {
          const row = await this.updatedAfterDrop(nome, err, deadline);
          if (row) {
            items.push(row);
            updated.push(nome);
          } else if (causeCode(err) === 'ECONNREFUSED') {
            failed.push({ nome, error: 'o WTA está fora do ar. Inicie o WTA e tente de novo' });
          } else {
            failed.push({ nome, error: `a conexão com o WTA caiu antes da resposta (${errorText(err)}). Ele ainda pode estar atualizando: reconsulte antes de tentar de novo` });
          }
          continue;
        }
        if (!res.ok) {
          failed.push({ nome, error: describeUpdateFailure(res.status, await res.json().catch(() => null)) });
          continue;
        }
        const after = await this.findExact(nome);
        if (after) items.push(after);
        if (after && !isMigrationPending(after)) updated.push(nome);
        else failed.push({ nome, error: 'o WTA aceitou o pedido, mas a versão instalada não mudou' });
      } catch (err) {
        failed.push({ nome, error: errorText(err) });
      }
    }
    const done = updated.length ? `${updated.length} objeto(s) atualizado(s)` : 'Nenhum objeto foi atualizado';
    return {
      success: failed.length === 0,
      updated,
      failed,
      items,
      message: failed.length ? `${done}, ${failed.length} com falha.` : updated.length ? `${done}.` : 'Os objetos escolhidos já estavam atualizados.'
    };
  }
}
