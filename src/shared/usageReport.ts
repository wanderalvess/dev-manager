// Relatório de uso que sai da máquina (épico #11, issue #14). É o contrato com o Portal Tech V&D.
//
// Os dois caminhos (API do Portal e arquivo JSON) usam EXATAMENTE este payload, montado por `buildUsageReport`.
// Privacidade: só contadores e durações. Chaves de módulo/ação seguem o padrão estrito de usageKeys (um caminho,
// SQL ou e-mail nunca vira chave) e `validateUsageReport` rejeita qualquer campo fora da lista abaixo.

import type { UsageDays, UsageOrigin, UsageRisk } from './usageMetricsTypes';
import { addDays, dayKey, isDayKey } from './usageDates';
import { isUsageOrigin, isUsageSegment, parseUsageKey } from './usageKeys';
import { computeImpact } from './usageImpact';
import type { UsageBaselineOverrides } from './usageBaselines';
import { isUserRole, type UserRole } from './userRole';

export const USAGE_REPORT_SCHEMA_VERSION = 1;
/** Quantos dias, contando hoje, o relatório leva. O mesmo dia reenviado substitui o anterior no Portal. */
export const USAGE_REPORT_DAYS = 30;

/** Configuração do envio das métricas (Configurações → Uso & privacidade). Tudo desligado até a pessoa configurar. */
export interface UsageReportSettings {
  /** Envio diário à API do Portal Tech. */
  portalEnabled?: boolean;
  portalUrl?: string;
  /** Chave da API do Portal. Criptografada em repouso como os demais segredos; nunca vai no código (o repositório é público). */
  portalApiKey?: string;
  /** Grava e atualiza o próprio arquivo uma vez por dia numa pasta compartilhada. */
  sharedFolderEnabled?: boolean;
  sharedFolder?: string;
}

/** Estado do envio mostrado em Configurações → Uso & privacidade. */
export interface UsageReportStatus {
  portalEnabled: boolean;
  portalConfigured: boolean;
  sharedFolderEnabled: boolean;
  sharedFolderConfigured: boolean;
  lastSentAt: string | null;
  pendingDays: number;
  failures: number;
  lastError: string | null;
  nextRetryAt: string | null;
  sharedLastWriteAt: string | null;
  sharedLastError: string | null;
}

export type { UsageReportStatus as UsageReportStatusView };

export interface UsageReportResult {
  success: boolean;
  message: string;
}

export interface UsageReportCounter {
  module: string;
  action: string;
  origin: UsageOrigin;
  runs: number;
  ok: number;
  failed: number;
  totalMs: number;
}

export interface UsageReportDay {
  /** AAAA-MM-DD, dia local da máquina. */
  date: string;
  counters: UsageReportCounter[];
  /** Tempo economizado no dia (issue #13), em minutos inteiros. */
  savedMinutes: number;
  /** Chamadas de tools MCP no dia, por nível de risco. */
  mcpCallsByRisk: Record<UsageRisk, number>;
}

export interface UsageReport {
  schemaVersion: typeof USAGE_REPORT_SCHEMA_VERSION;
  /** UUID aleatório da instalação. Não identifica a pessoa. */
  installId: string;
  /** Papel escolhido (issue #15); ausente enquanto a pessoa não escolheu. */
  role?: UserRole;
  appVersion: string;
  periodStart: string;
  periodEnd: string;
  generatedAt: string;
  days: UsageReportDay[];
}

export interface BuildUsageReportInput {
  installId: string;
  role?: UserRole;
  appVersion: string;
  days: UsageDays;
  baselines: UsageBaselineOverrides;
  now: Date;
}

const RISKS: readonly UsageRisk[] = ['read', 'write', 'destructive'];
const MS_PER_MINUTE = 60_000;

/** Monta o relatório dos últimos `USAGE_REPORT_DAYS` dias. Só dias com uso entram; o período diz a janela inteira. */
export function buildUsageReport(input: BuildUsageReportInput): UsageReport {
  const periodEnd = dayKey(input.now);
  const periodStart = addDays(periodEnd, -(USAGE_REPORT_DAYS - 1));
  const days: UsageReportDay[] = [];

  for (const date of Object.keys(input.days).sort()) {
    if (!isDayKey(date) || date < periodStart || date > periodEnd) continue;
    const bucket = input.days[date];
    const counters: UsageReportCounter[] = [];
    const mcpCallsByRisk: Record<UsageRisk, number> = { read: 0, write: 0, destructive: 0 };
    for (const [key, c] of Object.entries(bucket)) {
      const parsed = parseUsageKey(key);
      if (!parsed || c.runs <= 0) continue;
      counters.push({ ...parsed, runs: c.runs, ok: c.ok, failed: c.failed, totalMs: Math.round(c.totalMs) });
      if (parsed.origin === 'mcp' && c.risk && RISKS.includes(c.risk)) mcpCallsByRisk[c.risk] += c.runs;
    }
    if (counters.length === 0) continue;
    counters.sort((a, b) => `${a.module}/${a.action}/${a.origin}`.localeCompare(`${b.module}/${b.action}/${b.origin}`));
    const saved = computeImpact({ [date]: bucket }, input.baselines, input.now).total.savedMs;
    days.push({ date, counters, savedMinutes: Math.round(saved / MS_PER_MINUTE), mcpCallsByRisk });
  }

  return {
    schemaVersion: USAGE_REPORT_SCHEMA_VERSION,
    installId: input.installId,
    ...(input.role ? { role: input.role } : {}),
    appVersion: input.appVersion,
    periodStart,
    periodEnd,
    generatedAt: input.now.toISOString(),
    days
  };
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const VERSION = /^[0-9A-Za-z.+-]{1,32}$/;

const exactKeys = (obj: object, allowed: readonly string[], required: readonly string[], where: string, errors: string[]) => {
  for (const key of Object.keys(obj)) if (!allowed.includes(key)) errors.push(`${where}: campo não permitido "${key}"`);
  for (const key of required) if (!(key in obj)) errors.push(`${where}: falta o campo "${key}"`);
};

const isCount = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v) && v >= 0;

/**
 * Valida um relatório contra o schema v1: lista fechada de campos em todos os níveis, módulo e ação no padrão
 * de chave, datas reais e contadores não negativos. Devolve a lista de problemas (vazia = válido). O Portal
 * deve aplicar a mesma regra; aqui ela garante que nada além de contadores sai desta máquina.
 */
export function validateUsageReport(value: unknown): string[] {
  const errors: string[] = [];
  if (!value || typeof value !== 'object' || Array.isArray(value)) return ['o relatório precisa ser um objeto'];
  const r = value as Record<string, unknown>;
  exactKeys(r, ['schemaVersion', 'installId', 'role', 'appVersion', 'periodStart', 'periodEnd', 'generatedAt', 'days'],
    ['schemaVersion', 'installId', 'appVersion', 'periodStart', 'periodEnd', 'generatedAt', 'days'], 'relatório', errors);
  if (r.schemaVersion !== USAGE_REPORT_SCHEMA_VERSION) errors.push('schemaVersion inválido');
  if (typeof r.installId !== 'string' || !UUID.test(r.installId)) errors.push('installId precisa ser um UUID');
  if (r.role !== undefined && !isUserRole(r.role)) errors.push('role inválido');
  if (typeof r.appVersion !== 'string' || !VERSION.test(r.appVersion)) errors.push('appVersion inválida');
  if (!isDayKey(r.periodStart) || !isDayKey(r.periodEnd)) errors.push('periodStart/periodEnd precisam ser AAAA-MM-DD');
  if (typeof r.generatedAt !== 'string' || !Number.isFinite(Date.parse(r.generatedAt))) errors.push('generatedAt inválido');
  if (!Array.isArray(r.days)) return [...errors, 'days precisa ser uma lista'];

  r.days.forEach((d, i) => {
    const where = `days[${i}]`;
    if (!d || typeof d !== 'object') return void errors.push(`${where}: precisa ser um objeto`);
    const day = d as Record<string, unknown>;
    exactKeys(day, ['date', 'counters', 'savedMinutes', 'mcpCallsByRisk'], ['date', 'counters', 'savedMinutes', 'mcpCallsByRisk'], where, errors);
    if (!isDayKey(day.date)) errors.push(`${where}: date inválida`);
    if (!isCount(day.savedMinutes)) errors.push(`${where}: savedMinutes inválido`);
    const risk = day.mcpCallsByRisk as Record<string, unknown> | undefined;
    if (!risk || typeof risk !== 'object') errors.push(`${where}: mcpCallsByRisk inválido`);
    else {
      exactKeys(risk, RISKS, RISKS, `${where}.mcpCallsByRisk`, errors);
      for (const k of RISKS) if (!isCount(risk[k])) errors.push(`${where}.mcpCallsByRisk.${k} inválido`);
    }
    if (!Array.isArray(day.counters)) return void errors.push(`${where}: counters precisa ser uma lista`);
    day.counters.forEach((c: unknown, j: number) => {
      const cw = `${where}.counters[${j}]`;
      if (!c || typeof c !== 'object') return void errors.push(`${cw}: precisa ser um objeto`);
      const counter = c as Record<string, unknown>;
      const fields = ['module', 'action', 'origin', 'runs', 'ok', 'failed', 'totalMs'];
      exactKeys(counter, fields, fields, cw, errors);
      if (!isUsageSegment(counter.module) || !isUsageSegment(counter.action)) errors.push(`${cw}: módulo/ação fora do padrão`);
      if (!isUsageOrigin(counter.origin)) errors.push(`${cw}: origin inválida`);
      for (const k of ['runs', 'ok', 'failed', 'totalMs']) if (!isCount(counter[k])) errors.push(`${cw}.${k} inválido`);
    });
  });
  return errors;
}

/** Nome do arquivo da exportação manual: `hub-usage-<installId>-<data>.json`. */
export const usageReportFilename = (installId: string, date: string): string => `hub-usage-${installId}-${date}.json`;

/** Nome do arquivo na pasta compartilhada: fixo por instalação, para o app só atualizar o próprio arquivo. */
export const usageReportSharedFilename = (installId: string): string => `hub-usage-${installId}.json`;

export const serializeUsageReport = (report: UsageReport): string => JSON.stringify(report, null, 2);

/** Pasta compartilhada válida: absoluta ou de rede (UNC), sem byte nulo e sem `..`. O nome do arquivo é fixo. */
export function isValidSharedFolder(folder: unknown): folder is string {
  if (typeof folder !== 'string') return false;
  const f = folder.trim();
  if (!f || f.includes('\0') || /(^|[\\/])\.\.([\\/]|$)/.test(f)) return false;
  return /^[A-Za-z]:[\\/]/.test(f) || f.startsWith('\\\\') || f.startsWith('/');
}
