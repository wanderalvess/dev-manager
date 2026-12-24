/**
 * Ordem das camadas que flutuam sobre a página, de baixo para cima. Classes literais, para o Tailwind enxergar.
 * Confirmação e aviso rápido ficam sempre por cima: eles respondem a algo que a pessoa fez na camada de baixo.
 */
export const LAYER = {
  modal: 'z-50',
  tour: 'z-9999',
  /** Convites do primeiro uso: papel e tutoriais das telas. */
  invite: 'z-10001',
  onboarding: 'z-10002',
  home: 'z-10003',
  /** Suporte e prévia do relatório: abrem também a partir da tela de início. */
  overHome: 'z-10004',
  confirm: 'z-10010',
  toast: 'z-10020'
} as const;
