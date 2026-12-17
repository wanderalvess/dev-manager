import type {
  RoutineDependenciesResult,
  RoutineDependenciesUpdateResult,
  WtaMigration
} from '../../../shared/types';
import { ROUTINE_DEPENDENCIES, isMigrationPending, toMigrationPayload } from '../../../shared/routineDependencies';
import { isSafeUrl } from '../../utils/security';

/** O que o serviço precisa do WTA: endereço, o token salvo e como refazer o login. */
export interface WtaAccess {
  getWtaUrl(): string | undefined;
  getAuthToken(): string | undefined;
  /** Refaz o login no WTA e devolve o token novo (ou null se não conseguiu). */
  login(): Promise<string | null>;
}

const DEFAULT_WTA_URL = 'http://localhost:8889';
const ROUTINE_CODE = /^\d{1,5}$/;
const MIGRATIONS_SEARCH = '/winthor/ferramenta/servidor/v1/migrations/search';
const DATABASE_UPDATE = '/winthor/ferramenta/servidor/v1/database/update?versao-winthor=Latest';

/**
 * Objetos de banco que impedem uma rotina de abrir (ex.: 814 → LOGISTICA e PERMISSAO_ACESSO.930): consulta o WTA e
 * atualiza os pendentes, como o "Atualizar dependências" do PCINF000.
 */
export class RoutineDependenciesService {
  constructor(
    private readonly wta: WtaAccess,
    private readonly fetchFn: typeof fetch = fetch
  ) {}

  /** Só rotinas conhecidas: o código vem da tela/REST e não pode virar chave arbitrária (ex.: `constructor`). */
  private namesFor(routine: string): string[] | null {
    if (!ROUTINE_CODE.test(routine)) return null;
    return Object.prototype.hasOwnProperty.call(ROUTINE_DEPENDENCIES, routine) ? ROUTINE_DEPENDENCIES[routine] : null;
  }

  /** Chamada autenticada ao WTA (cookie suukie + Bearer); em 401/403 refaz o login uma vez e repete. */
  private async wtaFetch(path: string, init: { method?: string; body?: unknown } = {}): Promise<Response> {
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
        signal: AbortSignal.timeout(60_000)
      });
    };

    let res = await call(this.wta.getAuthToken());
    if (res.status === 401 || res.status === 403) {
      const fresh = await this.wta.login();
      if (fresh) res = await call(fresh);
    }
    return res;
  }

  /** Situação no banco dos objetos que a rotina exige. */
  async getDependencies(routine: string): Promise<RoutineDependenciesResult> {
    const names = this.namesFor(routine);
    if (!names) {
      return { success: false, routine, items: [], notFound: [], message: `Sem dependências conhecidas para a rotina ${routine}.` };
    }
    const items: WtaMigration[] = [];
    const notFound: string[] = [];
    try {
      for (const nome of names) {
        const res = await this.wtaFetch(`${MIGRATIONS_SEARCH}?versao-winthor=Latest&nome=${encodeURIComponent(nome)}&page=0&size=25`);
        if (!res.ok) {
          return {
            success: false,
            routine,
            items,
            notFound,
            message: `WTA recusou a busca de "${nome}" (HTTP ${res.status}). Confira login e senha do WTA em Configurações.`
          };
        }
        const data = (await res.json().catch(() => [])) as WtaMigration[];
        const exact = Array.isArray(data) ? data.find((m) => m.nome?.toUpperCase() === nome.toUpperCase()) : undefined;
        if (exact) items.push(exact);
        else notFound.push(nome);
      }
      return { success: true, routine, items, notFound };
    } catch (err) {
      return { success: false, routine, items, notFound, message: `WTA inacessível: ${(err as Error)?.message || 'erro de conexão'}. Inicie o WTA (no Ambiente Dev) e clique em Reconsultar.` };
    }
  }

  /** Atualiza no banco, um a um, os objetos pendentes da rotina. Mexe no banco do WTA: a tela confirma antes de chamar. */
  async updateDependencies(routine: string): Promise<RoutineDependenciesUpdateResult> {
    const deps = await this.getDependencies(routine);
    if (!deps.success) {
      return { success: false, routine, updated: [], failed: [], message: deps.message || 'Falha ao consultar dependências.' };
    }
    const pending = deps.items.filter((m) => isMigrationPending(m) && m.updatable);
    if (pending.length === 0) {
      return { success: true, routine, updated: [], failed: [], message: 'Nenhum objeto pendente: as dependências já estão atualizadas.' };
    }

    const updated: string[] = [];
    const failed: { nome: string; error: string }[] = [];
    for (const m of pending) {
      try {
        const res = await this.wtaFetch(DATABASE_UPDATE, { method: 'POST', body: toMigrationPayload(m as WtaMigration & Record<string, unknown>) });
        if (res.ok) updated.push(m.nome);
        else failed.push({ nome: m.nome, error: `HTTP ${res.status}` });
      } catch (err) {
        failed.push({ nome: m.nome, error: (err as Error)?.message || 'erro de conexão' });
      }
    }
    return {
      success: failed.length === 0,
      routine,
      updated,
      failed,
      message: failed.length
        ? `${updated.length} atualizado(s), ${failed.length} com falha.`
        : `${updated.length} objeto(s) atualizado(s). Tente abrir a rotina ${routine} novamente.`
    };
  }
}
