import fs from 'fs';
import path from 'path';
import type { AssistantConnectResult, AssistantConnectState, AssistantId, AssistantTarget } from '../../../shared/assistantConnect';
import { describeWriteError, writeFileAtomicSync } from '../../utils/atomicWrite';
import type { ClaudeRunner } from './claudeCodeCli';
import { buildHubEntry, HUB_SERVER_NAME, inspectConfig, upsertHubEntry, type HubEntryStatus, type HubMcpEntry } from './hubMcpEntry';

export interface AssistantConnectDeps {
  home: string;
  appData: string;
  localAppData: string;
  /** Pasta alternativa do Claude Code (`CLAUDE_CONFIG_DIR`). */
  claudeConfigDir?: string;
  exe: string;
  script: string;
  /** Motivo pelo qual esta execução do Hub não pode ser registrada. */
  unavailable?: string;
  /** `null` quando o Claude Code não está instalado. */
  claude: ClaudeRunner | null;
  probe: (entry: HubMcpEntry) => Promise<number>;
}

interface Destination {
  id: AssistantId;
  label: string;
  file: string;
  rootKey: 'servers' | 'mcpServers';
  installed: boolean;
}

/** Registra o MCP do Hub nos assistentes instalados, sem mexer nos outros servidores de cada arquivo. */
export class AssistantConnectService {
  constructor(private readonly deps: AssistantConnectDeps) {}

  private destinations(): Destination[] {
    const { home, appData, localAppData, claudeConfigDir, claude } = this.deps;
    const inside = (dir: string, id: AssistantId, label: string): Destination => ({ id, label, file: path.join(dir, 'mcp.json'), rootKey: 'servers', installed: fs.existsSync(dir) });
    const all: Destination[] = [
      inside(path.join(appData, 'Code', 'User'), 'vscode', 'VS Code (GitHub Copilot)'),
      inside(path.join(appData, 'Code - Insiders', 'User'), 'vscode-insiders', 'VS Code Insiders (GitHub Copilot)'),
      inside(path.join(localAppData, 'github-copilot', 'intellij'), 'intellij', 'IntelliJ (GitHub Copilot)'),
      { id: 'claude-code', label: 'Claude Code', file: path.join(claudeConfigDir || home, '.claude.json'), rootKey: 'mcpServers', installed: !!claude }
    ];
    return all.filter((d) => d.installed);
  }

  private read(file: string): string {
    return fs.existsSync(file) ? fs.readFileSync(file, 'utf-8') : '';
  }

  private inspect(dest: Destination): HubEntryStatus {
    try {
      return inspectConfig(this.read(dest.file), dest.rootKey, buildHubEntry(this.deps.exe, this.deps.script, false));
    } catch {
      return { status: 'unreadable', readOnly: false, duplicates: [] };
    }
  }

  state(): AssistantConnectState {
    if (this.deps.unavailable) return { unavailable: this.deps.unavailable, targets: [] };
    return {
      targets: this.destinations().map((d): AssistantTarget => {
        const { status, readOnly, duplicates } = this.inspect(d);
        return { id: d.id, label: d.label, file: d.file, status, readOnly, duplicates };
      })
    };
  }

  /** Testa primeiro e só então grava: um servidor que não sobe não chega ao arquivo da pessoa. */
  async connect(id: AssistantId, readOnly: boolean): Promise<AssistantConnectResult> {
    try {
      if (this.deps.unavailable) throw new Error(this.deps.unavailable);
      const dest = this.destinations().find((d) => d.id === id);
      if (!dest) throw new Error('Esse assistente não foi encontrado nesta máquina.');
      const entry = buildHubEntry(this.deps.exe, this.deps.script, readOnly);
      let tools: number;
      try {
        tools = await this.deps.probe(entry);
      } catch (err) {
        throw new Error(`O servidor do Hub não respondeu ao teste, e nada foi gravado. ${message(err)}`, { cause: err });
      }
      if (dest.id === 'claude-code') await this.registerInClaude(entry, this.inspect(dest));
      else this.writeFile(dest, entry);
      const after = this.inspect(dest);
      if (after.status !== 'connected' || after.readOnly !== readOnly) throw new Error(`O registro não ficou em ${dest.file}. Feche o programa e tente de novo.`);
      return { success: true, tools };
    } catch (err) {
      return { success: false, tools: 0, error: message(err) };
    }
  }

  private writeFile(dest: Destination, entry: HubMcpEntry): void {
    const before = this.read(dest.file);
    const after = upsertHubEntry(before, dest.rootKey, entry);
    if (after === before) return;
    if (before) fs.copyFileSync(dest.file, `${dest.file}.hub-backup`);
    try {
      writeFileAtomicSync(dest.file, after);
    } catch (err) {
      throw new Error(`Não foi possível gravar em ${dest.file}. ${describeWriteError(err)}`, { cause: err });
    }
  }

  /** O Claude Code reescreve o próprio arquivo o tempo todo, então quem grava é o comando dele. */
  private async registerInClaude(entry: HubMcpEntry, old: HubEntryStatus): Promise<void> {
    const run = this.deps.claude!;
    const add = (value: unknown) => run(['mcp', 'add-json', HUB_SERVER_NAME, JSON.stringify(value), '--scope', 'user']);
    if (old.status === 'unreadable') throw new Error('Não consegui ler a configuração do Claude Code.');
    if (old.current === undefined) return add(entry);
    await run(['mcp', 'remove', HUB_SERVER_NAME, '--scope', 'user']);
    try {
      await add(entry);
    } catch (err) {
      await add(old.current).catch(() => undefined);
      throw err;
    }
  }
}

const message = (err: unknown): string => (err instanceof Error ? err.message : String(err));
