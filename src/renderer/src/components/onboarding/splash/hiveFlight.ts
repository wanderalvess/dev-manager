// A saída da abertura: para onde a colmeia dela voa e em que escala, para pousar exatamente sobre a da tela de início.

/**
 * Mede o centro e o tamanho das duas colmeias e deixa o trajeto em variáveis CSS na raiz da abertura (splashIntro.css).
 * Sem colmeia visível na tela de baixo (primeiro acesso ou janela estreita) não marca nada: a abertura encolhe até o logo.
 */
export function aimAtStartHive(intro: HTMLElement): void {
  const from = intro.querySelector<HTMLElement>('.hub-anchor');
  const to = document.querySelector<HTMLElement>('[data-hive-target]');
  if (!from || !to || to.offsetParent === null) return;
  const a = from.getBoundingClientRect();
  const b = to.getBoundingClientRect();
  const scale = parseFloat(getComputedStyle(to).fontSize) / parseFloat(getComputedStyle(from).fontSize);
  if (!Number.isFinite(scale) || scale <= 0) return;
  intro.style.setProperty('--fly-x', `${b.left - a.left}px`);
  intro.style.setProperty('--fly-y', `${b.top - a.top}px`);
  intro.style.setProperty('--fly-scale', String(scale));
  intro.dataset.handoff = 'true';
}
