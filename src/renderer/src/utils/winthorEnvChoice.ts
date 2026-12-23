import type { StackTopology, StackTopologyNode } from './dockerContainerUtils';
import type { GuideStatus, GuideTone, WinthorGuide } from './winthorGuide';

/** O que a tela Ambiente WinThor mostra: o instalado no Windows, o dos containers ou os dois. */
export type WinthorEnvView = 'local' | 'docker' | 'both';
export type WinthorEnvKind = Exclude<WinthorEnvView, 'both'>;

export const ENV_VIEW_STORAGE_KEY = 'winthor.envView';
/** Chave antiga: só guardava "Local"; a ausência queria dizer containers, sem a pessoa ter escolhido. */
export const LEGACY_ENV_STORAGE_KEY = 'winthor.envSource';

/** A escolha guardada; null quando a pessoa ainda não escolheu. */
export function readEnvView(storage: Pick<Storage, 'getItem'>): WinthorEnvView | null {
  const saved = storage.getItem(ENV_VIEW_STORAGE_KEY);
  if (saved === 'local' || saved === 'docker' || saved === 'both') return saved;
  return storage.getItem(LEGACY_ENV_STORAGE_KEY) === '__local__' ? 'local' : null;
}

export const showsEnv = (view: WinthorEnvView | null, kind: WinthorEnvKind) => view === 'both' || view === kind;

export type EnvPartState = 'running' | 'stopped' | 'absent';

export interface EnvSummary {
  label: string;
  tone: GuideTone | 'neutral';
  parts: { label: string; state: EnvPartState }[];
}

const LABEL: Record<WinthorEnvKind, Record<GuideStatus, string>> = {
  local: { 'wrong-runtime': 'Só no Windows', 'docker-off': 'Sem leitura', 'not-created': 'Não instalado', incomplete: 'Incompleto', starting: 'Subindo…', stopped: 'Parado', partial: 'Parte ligada', running: 'No ar' },
  docker: { 'wrong-runtime': 'Outra distro escolhida', 'docker-off': 'Docker desligado', 'not-created': 'Não criado', incomplete: 'Incompleto', starting: 'Subindo…', stopped: 'Parado', partial: 'Parte ligada', running: 'No ar' }
};

const part = (label: string, node: StackTopologyNode) => ({ label, state: !node.exists ? ('absent' as const) : node.running ? ('running' as const) : ('stopped' as const) });

/** Estado resumido de um ambiente para o cartão da escolha; sem `guide`, a primeira leitura ainda não terminou. */
export function envSummary(kind: WinthorEnvKind, guide: Pick<WinthorGuide, 'status' | 'tone'> | null, topology: Pick<StackTopology, 'oracle' | 'wta' | 'wsh'>): EnvSummary {
  if (!guide) return { label: 'Lendo…', tone: 'neutral', parts: [] };
  // Com o Docker desligado (ou no Docker errado) não se sabe o estado das peças: "não criado" enganaria
  const unknown = guide.status === 'docker-off' || guide.status === 'wrong-runtime';
  const neutral = guide.status === 'stopped' || guide.status === 'not-created';
  return {
    label: LABEL[kind][guide.status],
    tone: neutral ? 'neutral' : guide.tone,
    parts: unknown ? [] : [part('Banco', topology.oracle), part('WTA', topology.wta), part('WSH', topology.wsh)]
  };
}
