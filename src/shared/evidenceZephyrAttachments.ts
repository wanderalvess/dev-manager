import type { EvidenceStep } from './evidenceTypes';

/** Print de um passo que vai como anexo da execução no Zephyr. */
export interface ZephyrAttachmentPlanItem {
  stepId: string;
  /** Arquivo PNG dentro da pasta da sessão. */
  file: string;
  /** Nome do anexo no Zephyr: "passo-2-total-do-pedido.png". O número deixa saber de qual passo é o print. */
  name: string;
}

/** Resultado do envio dos prints: o resultado do Zephyr já foi gravado; falha aqui não o desfaz. */
export interface ZephyrAttachmentReport {
  attached: string[];
  failed: { name: string; error: string }[];
}

export interface ZephyrPublishResult {
  status: string;
  cycleKey: string;
  caseKey: string;
  /** Id do resultado criado no Zephyr; ausente quando o Zephyr não o devolveu. */
  resultId?: number;
  /** Quantos prints a evidência tinha para anexar (0 quando o QA não pediu ou não há prints). */
  planned: number;
  attachments: ZephyrAttachmentReport;
}

const slug = (title: string): string =>
  title
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40)
    .replace(/-+$/g, '');

/**
 * Um anexo por passo que tem print, na ordem dos passos. A numeração é a posição do passo na evidência (a mesma que
 * a tela mostra), e o nome só leva letras, números e hífen para o Zephyr e o Cloudflare não recusarem o arquivo.
 */
export function buildZephyrAttachmentPlan(steps: readonly EvidenceStep[]): ZephyrAttachmentPlanItem[] {
  const plan: ZephyrAttachmentPlanItem[] = [];
  steps.forEach((step, i) => {
    if (!step.screenshot) return;
    const title = slug(step.title);
    plan.push({ stepId: step.id, file: step.screenshot, name: `passo-${i + 1}${title ? `-${title}` : ''}.png` });
  });
  return plan;
}

/** Frase para o QA depois da publicação: o resultado sempre aparece, os prints só quando havia o que anexar. */
export function describeZephyrPublish(result: ZephyrPublishResult): { text: string; ok: boolean } {
  const base = `Resultado ${result.status} publicado em ${result.cycleKey} para ${result.caseKey}.`;
  if (result.planned === 0) return { text: base, ok: true };
  const { attached, failed } = result.attachments;
  if (failed.length === 0) return { text: `${base} ${attached.length} ${attached.length === 1 ? 'print anexado' : 'prints anexados'}.`, ok: true };
  const reason = failed[0].error;
  const sent = attached.length ? `${attached.length} de ${result.planned} prints foram anexados; ` : '';
  return {
    text: `${base} O resultado está no Zephyr, mas ${sent}${failed.length} ${failed.length === 1 ? 'print não foi anexado' : 'prints não foram anexados'}: ${reason} ${result.resultId ? 'Reenvie só o que faltou ou anexe à mão' : `Anexe-${failed.length === 1 ? 'o' : 'os'} à mão`} na execução (ficam na pasta da evidência).`,
    ok: false
  };
}
