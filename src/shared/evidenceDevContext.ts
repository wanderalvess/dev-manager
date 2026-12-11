import type { EvidenceSession, EvidenceStep } from './evidenceTypes';

/** O que o Hub sabe do ambiente do dev no momento: projeto git, banco e Karaf. Cada parte é opcional. */
export interface DevEnvironmentSnapshot {
  project?: {
    name: string;
    branch: string;
    detachedHead?: boolean;
    commit?: { hash: string; subject: string; date?: string };
    uncommitted?: number;
    remoteUrl?: string;
  };
  /** Conexões de banco cadastradas no Hub (nome · tipo · banco). */
  databases?: string[];
  /** Karaf respondendo na porta SSH. */
  karafOnline?: boolean;
}

/** Texto do campo "Ambiente" a partir do que o Hub leu. Uma informação por linha, sem senha nem URL com credencial. */
export function formatDevEnvironment(snap: DevEnvironmentSnapshot): string {
  const lines: string[] = [];
  const p = snap.project;
  if (p) {
    lines.push(`Projeto: ${p.name} · ${p.detachedHead ? 'commit avulso' : 'branch'} ${p.branch}`);
    if (p.commit) lines.push(`Último commit: ${p.commit.hash} ${p.commit.subject}${p.commit.date ? ` (${p.commit.date})` : ''}`);
    if (p.uncommitted) lines.push(`Alterações não commitadas: ${p.uncommitted} ${p.uncommitted === 1 ? 'arquivo' : 'arquivos'}`);
  }
  if (snap.databases?.length) lines.push(`Banco: ${snap.databases.join('; ')}`);
  if (snap.karafOnline !== undefined) lines.push(`Karaf: ${snap.karafOnline ? 'no ar' : 'fora do ar'}`);
  return lines.join('\n');
}

/**
 * Janela de tempo de um passo: do passo anterior (ou 5 min antes deste, se for o primeiro) até agora.
 * É o intervalo em que o dev fez o que o passo prova; o log e o SQL fora dele são ruído.
 */
export function stepWindow(session: EvidenceSession, step: EvidenceStep, now: Date): { since: Date; until: Date } {
  const index = session.steps.findIndex((s) => s.id === step.id);
  const previous = index > 0 ? session.steps[index - 1] : undefined;
  const created = new Date(step.createdAt);
  const since = previous ? new Date(previous.createdAt) : new Date(created.getTime() - 5 * 60_000);
  return { since: since.getTime() > created.getTime() ? new Date(created.getTime() - 5 * 60_000) : since, until: now };
}

/** Data/hora do início da linha do log do Karaf: "2026-12-11 10:15:02,123" ou "2026-12-11T10:15:02.123". */
const LOG_TIME = /^(\d{4}-\d{2}-\d{2})[ T](\d{2}:\d{2}:\d{2})(?:[.,](\d{1,3}))?/;

const parseLogTime = (line: string): Date | null => {
  const m = LOG_TIME.exec(line);
  if (!m) return null;
  // O Karaf grava no fuso da máquina: a data sem fuso é lida como hora local, igual ao createdAt exibido.
  const d = new Date(`${m[1]}T${m[2]}.${(m[3] ?? '0').padEnd(3, '0')}`);
  return Number.isNaN(d.getTime()) ? null : d;
};

export const KARAF_LOG_MAX_LINES = 300;
const KARAF_LOG_MAX_CHARS = 20_000;

/**
 * Recorta do log do Karaf só as linhas da janela do passo. Linhas sem hora (stack trace, continuação)
 * seguem a linha com hora anterior. Sem nenhuma linha com hora, devolve o fim do log.
 */
export function sliceKarafLog(output: string, since: Date, until: Date): { text: string; lines: number; matched: boolean } {
  const all = output.replace(/\r\n/g, '\n').split('\n');
  let anyTime = false;
  let inside = false;
  const picked: string[] = [];
  for (const line of all) {
    const t = parseLogTime(line);
    if (t) {
      anyTime = true;
      inside = t.getTime() >= since.getTime() - 1000 && t.getTime() <= until.getTime() + 1000;
    }
    if (inside && line.trim()) picked.push(line);
  }
  const chosen = anyTime ? picked : all.filter((l) => l.trim()).slice(-80);
  const tail = chosen.slice(-KARAF_LOG_MAX_LINES);
  let text = tail.join('\n');
  if (text.length > KARAF_LOG_MAX_CHARS) text = text.slice(text.length - KARAF_LOG_MAX_CHARS);
  return { text, lines: tail.length, matched: anyTime };
}

/** Uma instrução vista pela captura do Statement Tracer (subconjunto de OracleRecentStatement). */
export interface CapturedSql {
  sqlId: string;
  sqlText: string;
  interpolatedSql?: string;
  lastActiveTime: string | null;
  executions: number | null;
  module?: string | null;
}

/** Oracle devolve LAST_ACTIVE_TIME como "2026-12-11 10:15:02" ou ISO; sem fuso, é hora local. */
const parseOracleTime = (value: string | null): Date | null => {
  if (!value) return null;
  const d = new Date(/^\d{4}-\d{2}-\d{2} \d/.test(value) ? value.replace(' ', 'T') : value);
  return Number.isNaN(d.getTime()) ? null : d;
};

/** SQLs ativos na janela do passo, do mais antigo ao mais recente, com binds substituídos quando houver. */
export function sqlInWindow(statements: readonly CapturedSql[], since: Date, until: Date, max = 20): CapturedSql[] {
  return statements
    .map((s) => ({ s, t: parseOracleTime(s.lastActiveTime) }))
    .filter(({ t }) => t && t.getTime() >= since.getTime() - 1000 && t.getTime() <= until.getTime() + 1000)
    .sort((a, b) => (a.t as Date).getTime() - (b.t as Date).getTime())
    .slice(-max)
    .map(({ s }) => s);
}

/** Texto do bloco SQL: cada instrução com o SQL_ID e as execuções, separadas por linha em branco. */
export function formatCapturedSql(statements: readonly CapturedSql[]): string {
  return statements
    .map((s) => {
      const head = `-- ${s.sqlId}${s.executions !== null ? ` · ${s.executions} exec.` : ''}${s.module ? ` · ${s.module}` : ''}`;
      return `${head}\n${(s.interpolatedSql || s.sqlText).trim().replace(/;?\s*$/, ';')}`;
    })
    .join('\n\n');
}

/** Item do checklist de entrega do dev. */
export interface EvidenceChecklistItem {
  id: string;
  label: string;
  done: boolean;
}

/** Checklist padrão de entrega para o dev. O dev pode marcar, renomear, apagar e acrescentar itens. */
export const DEFAULT_DEV_CHECKLIST: readonly string[] = [
  'Cenário principal testado',
  'Cenário de erro e validações testados',
  'Regressão nas rotinas e APIs afetadas',
  'Script de banco (DDL/DML) revisado e versionado',
  'Log sem erro depois da mudança',
  'Testes automatizados criados ou atualizados'
];

export const CHECKLIST_MAX = 30;

/** Limpa o checklist vindo do renderer: rótulo obrigatório e curto, id estável, no máximo CHECKLIST_MAX itens. */
export function sanitizeChecklist(raw: unknown, makeId: () => string): EvidenceChecklistItem[] {
  if (!Array.isArray(raw)) return [];
  const out: EvidenceChecklistItem[] = [];
  for (const item of raw) {
    const v = (item ?? {}) as { id?: unknown; label?: unknown; done?: unknown };
    const label = typeof v.label === 'string' ? v.label.replace(/\s+/g, ' ').trim().slice(0, 160) : '';
    if (!label) continue;
    const id = typeof v.id === 'string' && /^[A-Za-z0-9-]{1,60}$/.test(v.id) ? v.id : makeId();
    out.push({ id, label, done: v.done === true });
    if (out.length >= CHECKLIST_MAX) break;
  }
  return out;
}
