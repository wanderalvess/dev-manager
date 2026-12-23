/** Rola até a seção dentro do próprio guia: o mesmo guia pode estar aberto na Central de Ajuda e numa janela por cima. */
export function scrollToGuideSection(root: Element | null, id: string, behavior: ScrollBehavior = 'smooth'): void {
  (root ?? document).querySelector(`[id="${id}"]`)?.scrollIntoView({ behavior, block: 'start' });
}
