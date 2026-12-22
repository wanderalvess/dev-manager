import type React from 'react';
import { Database, Globe, StickyNote } from 'lucide-react';
import type { EvidenceBlockInput, EvidenceBlockKind, EvidenceHttpMethod, EvidencePhase } from '../../../../shared/evidenceTypes';
import type { HttpEnvironment, HttpMethod } from '../../../../shared/httpClientTypes';
import type { DatabaseConnectionConfig } from '../../../../shared/types';

export const BTN =
  'h-8 px-2.5 border border-border rounded-[10px] bg-card hover:bg-muted text-xs font-medium text-foreground flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed';
export const BTN_PRIMARY =
  'h-8 px-3 rounded-[10px] bg-primary text-primary-foreground hover:bg-primary/90 text-xs font-medium flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed';
export const FIELD = 'px-2.5 border border-input rounded-[10px] bg-card text-xs text-foreground placeholder:text-muted-foreground focus:outline-hidden focus:ring-2 focus:ring-ring w-full';
export const MONO = `${FIELD} py-2 font-mono resize-y`;
export const PHASE_TAG: Record<EvidencePhase, string> = {
  before: 'bg-warning/15 text-warning',
  after: 'bg-success/15 text-success',
  single: 'bg-muted text-muted-foreground'
};
export const KIND_ICON: Record<EvidenceBlockKind, React.ElementType> = { api: Globe, sql: Database, text: StickyNote };

export const errorText = (err: unknown): string => (err instanceof Error ? err.message : String(err));

/** Última chamada de API da sessão: o próximo passo costuma repetir a mesma requisição, então ela já vem preenchida. */
export interface ApiSuggestion {
  method: EvidenceHttpMethod;
  url: string;
  headers: string;
  body: string;
  environment?: string;
}

/** Pedido para abrir o compositor já no tipo escolhido (n muda a cada pedido, para reabrir mesmo no mesmo tipo). */
export interface ComposeRequest {
  kind: EvidenceBlockKind;
  /** Provas a abrir depois desta, uma de cada vez, só quando a anterior for anexada (cancelar encerra a fila). */
  then?: EvidenceBlockKind[];
  n: number;
}

export type BlockResult = Pick<EvidenceBlockInput, 'request' | 'response' | 'meta' | 'environment'>;

export interface StepBlocksApi {
  addBlock: (input: EvidenceBlockInput) => unknown;
  updateBlock: (blockId: string, patch: Partial<EvidenceBlockInput>) => unknown;
  deleteBlock: (blockId: string) => unknown;
  runHttp: (spec: { method: HttpMethod; url: string; headers: string; body: string; environmentId?: string }) => Promise<BlockResult>;
  runSql: (connectionId: string, sql: string) => Promise<BlockResult>;
  listConnections: () => Promise<DatabaseConnectionConfig[]>;
  listEnvironments: () => Promise<HttpEnvironment[]>;
}
