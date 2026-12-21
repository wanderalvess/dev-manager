import type { EvidenceHotkeyStepResult, EvidenceSession } from '../../../shared/evidenceTypes';

export interface HotkeyStepTarget {
  sessionId: string;
  stepId: string;
}

/**
 * Passo que recebe o print do atalho global na etapa Execução. `null` quando não há destino:
 * sem caso aberto/carregado, sem passo selecionado ou com o modal de bug aberto.
 */
export function hotkeyStepTarget(
  session: Pick<EvidenceSession, 'id' | 'steps'> | null | undefined,
  caseSessionId: string | undefined,
  selectedStepId: string | undefined,
  blocked: boolean
): HotkeyStepTarget | null {
  if (blocked || !session || !selectedStepId || session.id !== caseSessionId) return null;
  return session.steps.some((s) => s.id === selectedStepId) ? { sessionId: session.id, stepId: selectedStepId } : null;
}

/** Aviso do print recebido pelo atalho: erro, ou a posição do passo (1, 2, …) e se substituiu outro print. */
export function hotkeyStepNotice(result: EvidenceHotkeyStepResult, previous: Pick<EvidenceSession, 'steps'> | null | undefined): { text: string; tone: 'success' | 'error' } {
  if ('error' in result) return { text: `Não consegui capturar a tela: ${result.error}`, tone: 'error' };
  const index = previous?.steps.findIndex((s) => s.id === result.stepId) ?? -1;
  const position = index >= 0 ? index + 1 : result.session.steps.findIndex((s) => s.id === result.stepId) + 1;
  const replaced = index >= 0 && !!previous?.steps[index]?.screenshot;
  return { text: `Print ${replaced ? 'substituído' : 'capturado'} no passo ${position}.`, tone: 'success' };
}
