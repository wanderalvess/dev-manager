import type { KarafBundleInfo } from '../../../shared/types';

export type KarafBatchAction = 'start' | 'stop' | 'restart' | 'refresh' | 'uninstall';

const ACTION_LABEL: Record<KarafBatchAction, string> = {
  start: 'iniciar',
  stop: 'parar',
  restart: 'reiniciar',
  refresh: 'atualizar as ligações de',
  uninstall: 'desinstalar'
};

export const batchActionLabel = (action: KarafBatchAction): string => ACTION_LABEL[action];

/**
 * Bundles do lote que já ficaram como pedido e podem sair da seleção. O Karaf roda o lote num comando só e não diz
 * qual falhou: numa falha, quem responde é a lista relida (`after`); sem ela, ou em reiniciar/atualizar, ninguém sai.
 */
export function finishedBatchIds(
  action: KarafBatchAction,
  ids: readonly string[],
  success: boolean,
  after: readonly KarafBundleInfo[] | null
): string[] {
  if (success) return [...ids];
  if (!after) return [];
  const stateById = new Map(after.map((b) => [b.id, b.state]));
  return ids.filter((id) => {
    const state = stateById.get(id);
    if (state === undefined) return true;
    if (action === 'start') return state === 'Active';
    if (action === 'stop') return state === 'Resolved' || state === 'Installed';
    return false;
  });
}

/** "2 selecionados, 1 oculto pelo filtro". */
export function describeSelection(selectedCount: number, hiddenCount: number): string {
  const selected = `${selectedCount} ${selectedCount === 1 ? 'selecionado' : 'selecionados'}`;
  return hiddenCount > 0 ? `${selected}, ${hiddenCount} ${hiddenCount === 1 ? 'oculto' : 'ocultos'} pelo filtro` : selected;
}

/** Nomes para a confirmação do lote, com os escondidos pelo filtro marcados e a lista cortada em `max`. */
export function listBatchTargets(
  targets: readonly KarafBundleInfo[],
  visible: readonly { id: string }[],
  max = 12
): string {
  const visibleIds = new Set(visible.map((b) => b.id));
  // Os ocultos primeiro: são os que a pessoa não está vendo na tela.
  const ordered = [...targets].sort((a, b) => Number(visibleIds.has(a.id)) - Number(visibleIds.has(b.id)));
  const lines = ordered
    .slice(0, max)
    .map((b) => `${b.id}  ${b.name}${visibleIds.has(b.id) ? '' : '  (oculto pelo filtro)'}`);
  if (ordered.length > max) lines.push(`e mais ${ordered.length - max}`);
  return lines.join('\n');
}
