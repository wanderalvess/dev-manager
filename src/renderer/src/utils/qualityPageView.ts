import type { TestExecutionResult } from '../../../shared/types';
import {
  calculateQualityMetrics,
  getDefaultValidationItems,
  type QualityMetrics,
  type QualityValidationItem,
  type ValidationCategory,
  type ValidationItemStatus
} from './qualityPageUtils';

export const QUALITY_STORAGE_KEY_VALIDATION = 'devManager:quality:validationItemsV1';
export const QUALITY_STORAGE_KEY_RELEASE = 'devManager:quality:releaseVersion';
export const QUALITY_DEFAULT_RELEASE = '';

export type QualityTabMode = 'matrix' | 'readiness';

// Release gravada pelas versões anteriores como valor padrão (nunca digitada pelo usuário)
const LEGACY_DEFAULT_RELEASE = 'v1.24.0';
const LEGACY_SEED_IDS = new Set(['val-1', 'val-2']);

export function migrateLegacyRelease(value: string): string {
  return value === LEGACY_DEFAULT_RELEASE ? QUALITY_DEFAULT_RELEASE : value;
}

// As versões anteriores gravavam no navegador cenários-modelo já com resultado ("Aprovado" / "Em teste", testador
// "QA Team") sem que nada tivesse sido verificado. Só os itens ainda com a assinatura intacta voltam a "pendente".
export function migrateLegacySeedItems(items: QualityValidationItem[]): QualityValidationItem[] {
  return items.map((item) => {
    const isUntouchedSeed =
      LEGACY_SEED_IDS.has(item.id) &&
      item.testerName === 'QA Team' &&
      (item.status === 'passed' || item.status === 'in_progress');
    if (!isUntouchedSeed) return item;
    const rest = { ...item };
    delete rest.testerName;
    delete rest.testedVersion;
    return { ...rest, status: 'pending' };
  });
}

export function readStoredReleaseVersion(): string {
  try {
    return migrateLegacyRelease(localStorage.getItem(QUALITY_STORAGE_KEY_RELEASE) || QUALITY_DEFAULT_RELEASE);
  } catch {
    return QUALITY_DEFAULT_RELEASE;
  }
}

export function readStoredValidationItems(): QualityValidationItem[] {
  try {
    const raw = localStorage.getItem(QUALITY_STORAGE_KEY_VALIDATION);
    const parsed = raw ? JSON.parse(raw) : null;
    if (Array.isArray(parsed) && parsed.every((i) => i && typeof i.id === 'string' && typeof i.title === 'string')) {
      return migrateLegacySeedItems(parsed);
    }
  } catch {
    // fallback
  }
  return getDefaultValidationItems();
}

export function getStatusSelectClass(status: ValidationItemStatus): string {
  switch (status) {
    case 'passed':
      return 'bg-success/10 text-success border-success/30';
    case 'failed':
      return 'bg-danger/10 text-danger border-danger/30';
    case 'in_progress':
      return 'bg-info/10 text-info border-info/30';
    case 'blocked':
      return 'bg-warning/10 text-warning border-warning/30';
    default:
      return 'bg-muted text-muted-foreground border-border';
  }
}

export function getCategoryLabel(category: ValidationCategory): string {
  switch (category) {
    case 'routine':
      return 'Rotina Delphi';
    case 'service':
      return 'Serviço Karaf';
    case 'api':
      return 'API REST';
    default:
      return 'Fluxo E2E';
  }
}

// Cenários de fábrica continuam "exemplo" até o usuário mudar o título: identificados por id + título originais,
// sem gravar nada novo no navegador
const DEFAULT_ITEM_TITLES = new Map(getDefaultValidationItems().map((item) => [item.id, item.title]));

export function isExampleValidationItem(item: Pick<QualityValidationItem, 'id' | 'title'>): boolean {
  return DEFAULT_ITEM_TITLES.get(item.id) === item.title;
}

// openIssues = falhas + bloqueios + pendências: com qualquer um deles a release nunca é dada como pronta.
// started = algum cenário já saiu de "pendente"; antes disso não há o que avaliar
export function getReadinessVerdict(score: number, openIssues = 0, total = 1, started = true): {
  tone: 'neutral' | 'success' | 'warning' | 'danger';
  ringClass: string;
  title: string;
} {
  if (total === 0) {
    return {
      tone: 'neutral',
      ringClass: 'border-border bg-muted text-muted-foreground',
      title: 'Sem cenários para avaliar'
    };
  }
  if (!started) {
    return {
      tone: 'neutral',
      ringClass: 'border-border bg-muted text-muted-foreground',
      title: 'Aguardando início dos testes'
    };
  }
  if (score >= 80 && openIssues === 0) {
    return {
      tone: 'success',
      ringClass: 'border-success bg-success/10 text-success',
      title: 'Pronta para produção'
    };
  }
  if (score >= 50) {
    return {
      tone: 'warning',
      ringClass: 'border-warning bg-warning/10 text-warning',
      title: 'Atenção: testes em andamento'
    };
  }
  return {
    tone: 'danger',
    ringClass: 'border-danger bg-danger/10 text-danger',
    title: 'Ainda não está pronta'
  };
}

/** O que falta para liberar a versão: tudo que não está aprovado, do mais grave ao pendente. */
export function listOpenItems(items: QualityValidationItem[]): QualityValidationItem[] {
  return sortValidationItems(
    items.filter((item) => item.status !== 'passed'),
    'status',
    'asc'
  );
}

/** Cenários que ainda impedem dar a release como pronta: falha, bloqueio, pendência ou teste em andamento. */
export function countOpenIssues(metrics: QualityMetrics): number {
  return metrics.failed + metrics.blocked + metrics.pending + metrics.inProgress;
}

export function isReleaseReady(metrics: QualityMetrics): boolean {
  return metrics.total > 0 && metrics.readinessScore >= 80 && countOpenIssues(metrics) === 0;
}

const CATEGORY_ORDER: ValidationCategory[] = ['routine', 'service', 'api', 'e2e'];

/** Métricas dos cenários da Matriz agrupadas por categoria (sempre as 4, mesmo vazias). */
export function calculateCategoryBreakdown(
  items: QualityValidationItem[]
): Array<{ category: ValidationCategory; metrics: QualityMetrics }> {
  return CATEGORY_ORDER.map((category) => ({
    category,
    metrics: calculateQualityMetrics(items.filter((item) => item.category === category))
  }));
}

export function getReadinessSummary(failed: number, pending: number, total = 1, blocked = 0, inProgress = 0): string {
  if (total === 0) {
    return 'Cadastre cenários na Matriz para calcular a prontidão da release.';
  }
  if (pending === total) {
    return 'Nenhum cenário foi testado ainda. Mude o status na Matriz conforme a equipe de QA avança.';
  }
  if (failed > 0) {
    return `${failed} ${failed === 1 ? 'falha precisa ser corrigida' : 'falhas precisam ser corrigidas'} antes da entrega.`;
  }
  if (blocked > 0) {
    return `${blocked} ${blocked === 1 ? 'cenário está bloqueado' : 'cenários estão bloqueados'} e ainda não ${blocked === 1 ? 'pôde' : 'puderam'} ser validado${blocked === 1 ? '' : 's'}.`;
  }
  if (inProgress > 0) {
    return `${inProgress} ${inProgress === 1 ? 'cenário ainda está' : 'cenários ainda estão'} em teste${pending > 0 ? ` e ${pending} ${pending === 1 ? 'pendente' : 'pendentes'}` : ''}.`;
  }
  if (pending > 0) {
    return pending === 1 ? 'Falta testar 1 cenário.' : `Falta testar ${pending} cenários.`;
  }
  return 'Todos os testes foram executados com sucesso sem impedimentos técnicos.';
}

/** Largura percentual de um segmento da barra de progresso (evita divisão por zero). */
export function getProgressWidth(count: number, total: number): string {
  return `${(count / (total || 1)) * 100}%`;
}

export function buildNewValidationItem(input: {
  title: string;
  target: string;
  category: ValidationCategory;
  notes: string;
}): QualityValidationItem {
  return {
    id: `val-${Date.now()}`,
    title: input.title.trim(),
    targetName: input.target.trim(),
    category: input.category,
    status: 'pending',
    notes: input.notes.trim() || undefined,
    updatedAt: new Date().toISOString()
  };
}

export function applyRunnerResultToItem(
  item: QualityValidationItem,
  result: TestExecutionResult,
  newStatus: ValidationItemStatus
): QualityValidationItem {
  const runInfo = `[Auto-Runner ${result.runnerName}] Executado em ${new Date(
    result.executedAt
  ).toLocaleString('pt-BR')} - Status: ${result.status.toUpperCase()} (${result.passedCount} passaram, ${result.failedCount} falharam)`;
  return {
    ...item,
    status: newStatus,
    notes: item.notes ? `${item.notes}\n${runInfo}` : runInfo,
    updatedAt: new Date().toISOString()
  };
}

/** Execução abortada, ou que terminou sem rodar nenhum teste, não prova nada: o cenário fica bloqueado até nova execução. */
export function mapRunnerStatus(status: TestExecutionResult['status']): ValidationItemStatus {
  if (status === 'passed') return 'passed';
  if (status === 'aborted' || status === 'no_tests') return 'blocked';
  return 'failed';
}

/** Aplica o resultado do runner nos cenários vinculados; os demais ficam intactos. */
export function applyRunnerResultToItems(
  items: QualityValidationItem[],
  result: TestExecutionResult
): { items: QualityValidationItem[]; updatedCount: number; newStatus: ValidationItemStatus } {
  const linkedIds = result.linkedValidationItemIds ?? [];
  const newStatus = mapRunnerStatus(result.status);
  let updatedCount = 0;
  const next = items.map((item) => {
    if (!linkedIds.includes(item.id)) return item;
    updatedCount++;
    return applyRunnerResultToItem(item, result, newStatus);
  });
  return { items: next, updatedCount, newStatus };
}

export type EditableValidationFields = Pick<QualityValidationItem, 'title' | 'targetName' | 'category' | 'notes'>;

/** Edita só o cenário com o id informado e carimba `updatedAt`. */
export function updateValidationItem(
  items: QualityValidationItem[],
  id: string,
  patch: EditableValidationFields
): QualityValidationItem[] {
  return items.map((item) => (item.id === id ? { ...item, ...patch, updatedAt: new Date().toISOString() } : item));
}

export type QualitySortKey = 'status' | 'title' | 'targetName' | 'category' | 'updatedAt';
export type QualitySortDir = 'asc' | 'desc';

// Ordem "atenção primeiro": o que precisa de ação aparece antes do que já está aprovado
const STATUS_RANK: Record<ValidationItemStatus, number> = {
  failed: 0,
  blocked: 1,
  in_progress: 2,
  pending: 3,
  passed: 4
};

export function sortValidationItems(
  items: QualityValidationItem[],
  key: QualitySortKey | null,
  dir: QualitySortDir
): QualityValidationItem[] {
  if (!key) return items;
  const factor = dir === 'asc' ? 1 : -1;
  const value = (item: QualityValidationItem): number | string => {
    if (key === 'status') return STATUS_RANK[item.status] ?? STATUS_RANK.pending;
    if (key === 'updatedAt') return item.updatedAt ? Date.parse(item.updatedAt) || 0 : 0;
    return (item[key] ?? '').toLowerCase();
  };
  return [...items].sort((a, b) => {
    const va = value(a);
    const vb = value(b);
    if (typeof va === 'number' && typeof vb === 'number') return (va - vb) * factor;
    return String(va).localeCompare(String(vb), 'pt-BR') * factor;
  });
}

export const STATUS_LABELS: Record<ValidationItemStatus, string> = {
  pending: 'Pendente',
  in_progress: 'Em teste',
  passed: 'Aprovado',
  failed: 'Falha',
  blocked: 'Bloqueado'
};

function csvCell(value: string): string {
  // Neutraliza fórmulas (=, +, -, @) ao abrir no Excel e escapa aspas
  const safe = /^[=+\-@]/.test(value) ? `'${value}` : value;
  return `"${safe.replace(/"/g, '""')}"`;
}

export function generateQualityCsv(items: QualityValidationItem[]): string {
  const hasTester = items.some((item) => item.testerName);
  const hasVersion = items.some((item) => item.testedVersion);
  const header = ['Cenário', 'Alvo', 'Categoria', 'Status', ...(hasTester ? ['Responsável'] : []), ...(hasVersion ? ['Versão testada'] : []), 'Notas', 'Atualizado em'];
  const rows = items.map((item) =>
    [
      item.title,
      item.targetName,
      getCategoryLabel(item.category),
      STATUS_LABELS[item.status] ?? item.status,
      ...(hasTester ? [item.testerName ?? ''] : []),
      ...(hasVersion ? [item.testedVersion ?? ''] : []),
      (item.notes ?? '').replace(/\r?\n/g, ' '),
      item.updatedAt ?? ''
    ].map(csvCell).join(',')
  );
  // BOM para o Excel reconhecer UTF-8
  return '﻿' + [header.map(csvCell).join(','), ...rows].join('\r\n');
}

export function downloadQualityCsv(content: string, filename: string): void {
  const blob = new Blob([content], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
