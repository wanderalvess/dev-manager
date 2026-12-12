import { formatCapturedSql, formatDevEnvironment, sliceKarafLog, sqlInWindow, stepWindow, type DevEnvironmentSnapshot } from '../../../shared/evidenceDevContext';
import type { EvidenceBlockInput, EvidenceSession, EvidenceStep } from '../../../shared/evidenceTypes';
import type { DatabaseConnectionConfig, GitCommitInfo, GitProjectInfo, OracleCaptureState } from '../../../shared/types';

/** O que o coletor usa dos outros serviços do app. Injetado para testar sem git, Karaf nem Oracle. */
export interface DevContextDeps {
  getProjectInfo: (projectPath: string) => Promise<GitProjectInfo | null>;
  getCommitHistory: (projectPath: string, limit: number) => Promise<GitCommitInfo[]>;
  getDatabases: () => DatabaseConnectionConfig[];
  isKarafRunning: () => Promise<boolean>;
  getKarafLog: (lines: number) => Promise<{ success: boolean; output: string }>;
  listOracleCaptures: () => { connectionId: string; connectionName: string; state: OracleCaptureState }[];
  now?: () => Date;
}

export type DevBlockResult = { ok: true; block: EvidenceBlockInput } | { ok: false; error: string };

const hhmm = (d: Date) => d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit', second: '2-digit' });

/** Coleta o ambiente do dev (git, banco, Karaf) e as provas técnicas de um passo (log do Karaf, SQL do Oracle). */
export class DevContextCollector {
  constructor(private readonly deps: DevContextDeps) {}

  async environment(projectPath?: string): Promise<{ text: string; snapshot: DevEnvironmentSnapshot }> {
    const snap: DevEnvironmentSnapshot = {};
    if (projectPath?.trim()) {
      const info = await this.deps.getProjectInfo(projectPath).catch(() => null);
      if (info) {
        const [last] = await this.deps.getCommitHistory(projectPath, 1).catch(() => [] as GitCommitInfo[]);
        snap.project = {
          name: info.name,
          branch: info.currentBranch,
          detachedHead: info.detachedHead,
          uncommitted: info.uncommittedCount,
          ...(last ? { commit: { hash: last.hash, subject: last.message, date: last.date } } : {})
        };
      }
    }
    const dbs = this.deps.getDatabases();
    if (dbs.length) snap.databases = dbs.map((d) => `${d.name} (${d.type}${d.database ? ` · ${d.database}` : ''})`);
    snap.karafOnline = await this.deps.isKarafRunning().catch(() => false);
    return { text: formatDevEnvironment(snap), snapshot: snap };
  }

  /** Trecho do log do Karaf na janela do passo, como bloco de texto. */
  async karafLog(session: EvidenceSession, step: EvidenceStep): Promise<DevBlockResult> {
    const now = this.deps.now?.() ?? new Date();
    if (!(await this.deps.isKarafRunning().catch(() => false))) return { ok: false, error: 'O Karaf está fora do ar: não há log para anexar.' };
    const res = await this.deps.getKarafLog(2000).catch((err: unknown) => ({ success: false, output: err instanceof Error ? err.message : String(err) }));
    if (!res.success) return { ok: false, error: `Não consegui ler o log do Karaf${res.output ? `: ${res.output.slice(0, 200)}` : '.'}` };
    const { since, until } = stepWindow(session, step, now);
    const cut = sliceKarafLog(res.output, since, until);
    if (!cut.text) return { ok: false, error: `O log do Karaf não tem linhas entre ${hhmm(since)} e ${hhmm(until)}.` };
    const errors = cut.text.split('\n').filter((l) => /\|\s*(ERROR|WARN)\s*\|/.test(l)).length;
    return {
      ok: true,
      block: {
        kind: 'text',
        phase: 'single',
        title: 'Log do Karaf',
        response: cut.text,
        meta: cut.matched
          ? `${cut.lines} ${cut.lines === 1 ? 'linha' : 'linhas'} entre ${hhmm(since)} e ${hhmm(until)}${errors ? ` · ${errors} ERROR/WARN` : ''}`
          : `últimas ${cut.lines} linhas (o log não tem hora nas linhas)`
      }
    };
  }

  /** SQL que a captura do Statement Tracer viu na janela do passo, como bloco SQL. */
  oracleSql(session: EvidenceSession, step: EvidenceStep): DevBlockResult {
    const now = this.deps.now?.() ?? new Date();
    const captures = this.deps.listOracleCaptures().filter((c) => c.state.statements.length > 0);
    if (!captures.length) {
      return { ok: false, error: 'Nenhuma captura do Oracle em andamento. Ligue a captura em Banco › Statement Tracer antes de testar e anexe de novo.' };
    }
    const { since, until } = stepWindow(session, step, now);
    const parts: string[] = [];
    let total = 0;
    for (const c of captures) {
      const hits = sqlInWindow(c.state.statements, since, until);
      if (!hits.length) continue;
      total += hits.length;
      parts.push(captures.length > 1 ? `-- Conexão: ${c.connectionName}\n${formatCapturedSql(hits)}` : formatCapturedSql(hits));
    }
    if (!total) return { ok: false, error: `A captura do Oracle não viu SQL entre ${hhmm(since)} e ${hhmm(until)}.` };
    return {
      ok: true,
      block: {
        kind: 'sql',
        phase: 'single',
        title: 'SQL capturado do Oracle',
        request: parts.join('\n\n'),
        meta: `${total} ${total === 1 ? 'instrução' : 'instruções'} entre ${hhmm(since)} e ${hhmm(until)} · ${captures.map((c) => c.connectionName).join(', ')}`
      }
    };
  }
}
