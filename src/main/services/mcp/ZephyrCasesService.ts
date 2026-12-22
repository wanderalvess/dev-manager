import fs from 'fs';
import {
  buildCreateCasesArgs,
  buildCreateCycleArgs,
  cycleProblems,
  isZephyrProjectKey,
  parseProjectConfig,
  parsePublishResult,
  publishProblems,
  ZEPHYR_CASE_TOOLS,
  type ZephyrCycleInput,
  type ZephyrProjectInfo,
  type ZephyrPublishInput,
  type ZephyrPublishResult,
  type ZephyrServerOption,
  type ZephyrTarget
} from '../../../shared/zephyrCases';
import { isSafeLocalPath } from '../../utils/security';
import type { McpClientService } from './McpClientService';

const CHECK_BEFORE_RETRY = 'Confira no Zephyr se algo foi criado antes de enviar de novo.';

/**
 * Publica casos e ciclos chamando as tools do MCP do Zephyr direto, sem IA no meio. A autorização é a do próprio
 * servidor: ele pede a confirmação e só grava depois do aceite da pessoa na tela do Hub.
 */
export class ZephyrCasesService {
  constructor(
    private readonly mcp: Pick<McpClientService, 'list' | 'listTools' | 'callTool'>,
    /** Onde fica o `.zephyr/<PROJETO>.json` quando o QA não escolhe a pasta do time. */
    private readonly defaultWorkspace: string
  ) {}

  /** Servidores ligados, com o aviso de quais têm as tools de publicar. */
  servers(): Promise<ZephyrServerOption[]> {
    return Promise.all(
      this.mcp.list().filter((s) => s.enabled).map(async (s) => {
        const res = await this.mcp.listTools(s.id);
        const names = new Set(res.tools.map((t) => t.name));
        return { id: s.id, name: s.name, supported: res.success && ZEPHYR_CASE_TOOLS.every((t) => names.has(t)), ...(res.error ? { error: res.error } : {}) };
      })
    );
  }

  /** Campos do projeto (obrigatórios, opções e padrões), prioridades e pastas. Só lê do Zephyr; grava o `.zephyr` local. */
  async loadProject(target: ZephyrTarget): Promise<ZephyrProjectInfo> {
    if (!isZephyrProjectKey(target.projectKey)) throw new Error('Chave do projeto inválida (ex.: PROJ).');
    const { projectKey, serverId } = target;
    const config = parseProjectConfig(await this.call(serverId, 'zephyr_sync_project_config', { projectKey, workspacePath: this.workspace(target) }));
    const warnings: string[] = [];
    const optional = async <T>(label: string, tool: string, args: Record<string, unknown>, pick: (raw: unknown) => T[]): Promise<T[]> => {
      try {
        return pick(await this.call(serverId, tool, args));
      } catch (err) {
        warnings.push(`${label}: ${err instanceof Error ? err.message : String(err)}`);
        return [];
      }
    };
    const priorities = await optional('Prioridades', 'list_priorities', { projectKey }, (raw) =>
      (raw as { name?: unknown }[]).map((p) => String(p.name ?? '')).filter(Boolean)
    );
    const folders = await optional('Pastas', 'list_folders', { projectKey, folderType: 'TEST_CASE' }, (raw) =>
      (raw as { folders: { path?: unknown }[] }).folders.map((f) => String(f.path ?? '')).filter(Boolean)
    );
    return { projectKey, ...config, priorities, folders, warnings };
  }

  async publish(input: ZephyrPublishInput): Promise<ZephyrPublishResult> {
    this.assertReady(publishProblems(input, []));
    return parsePublishResult(await this.call(input.serverId, 'create_test_cases', buildCreateCasesArgs(input, this.workspace(input)), true), input.cases);
  }

  async createCycle(input: ZephyrCycleInput): Promise<{ key: string; warnings: string[] }> {
    this.assertReady(cycleProblems(input, []));
    const raw = (await this.call(input.serverId, 'create_test_cycle', buildCreateCycleArgs(input, this.workspace(input)), true)) as { key?: unknown; warnings?: unknown } | null;
    if (typeof raw?.key !== 'string') throw new Error(`O servidor MCP não devolveu a chave do ciclo. ${CHECK_BEFORE_RETRY}`);
    return { key: raw.key, warnings: Array.isArray(raw.warnings) ? raw.warnings.map(String) : [] };
  }

  private assertReady(problems: string[]): void {
    if (problems.length) throw new Error(problems.join(' '));
  }

  private workspace(target: ZephyrTarget): string {
    const chosen = target.workspace?.trim();
    if (!chosen) {
      fs.mkdirSync(this.defaultWorkspace, { recursive: true });
      return this.defaultWorkspace;
    }
    if (!isSafeLocalPath(chosen)) throw new Error('Pasta do projeto inválida.');
    if (!fs.existsSync(chosen) || !fs.statSync(chosen).isDirectory()) throw new Error('A pasta do projeto não existe mais. Escolha outra.');
    return chosen;
  }

  private async call(serverId: string, tool: string, args: Record<string, unknown>, writes = false): Promise<unknown> {
    const res = await this.mcp.callTool(serverId, tool, args);
    // isError = a tool respondeu recusando (nada criado). Sem ele, a conexão caiu e não dá para saber até onde foi.
    if (!res.success) throw new Error(writes && !res.isError ? `${res.error} ${CHECK_BEFORE_RETRY}` : res.error || 'O servidor MCP recusou o pedido.');
    try {
      return JSON.parse(res.text);
    } catch {
      throw new Error(`O servidor MCP respondeu num formato que o Hub não reconhece.${writes ? ` ${CHECK_BEFORE_RETRY}` : ''}`);
    }
  }
}
