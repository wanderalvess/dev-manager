// Papel de uso do Hub Manager (épico #11, issue #15). O papel só muda destaque e ordem dos módulos no
// menu e na tela inicial: ninguém perde acesso a nada. Também vai nas métricas de uso, para separar Dev e QA.

export const USER_ROLES = ['dev', 'qa', 'both'] as const;

export type UserRole = (typeof USER_ROLES)[number];

export const USER_ROLE_LABELS: Record<UserRole, string> = {
  dev: 'Desenvolvedor',
  qa: 'QA',
  both: 'Ambos'
};

export const USER_ROLE_HINTS: Record<UserRole, string> = {
  dev: 'Destaca Ambiente, Karaf, Banco e Git.',
  qa: 'Destaca Regressivo, TAUT, Test Runners e payloads, e põe Qualidade no topo do menu.',
  both: 'Não destaca nem reordena nada.'
};

/** Módulos em destaque por papel. 'both' não destaca nada: tudo tem o mesmo peso. */
export const ROLE_FOCUS_MODULES: Record<UserRole, readonly string[]> = {
  dev: ['env', 'karaf', 'database', 'git'],
  qa: ['quality-regression', 'quality-taut', 'quality-runners'],
  both: []
};

export const isUserRole = (value: unknown): value is UserRole =>
  typeof value === 'string' && (USER_ROLES as readonly string[]).includes(value);

/** Valor vindo de fora (config, IPC, REST): devolve o papel válido ou `undefined` (= ainda não escolhido). */
export const normalizeUserRole = (value: unknown): UserRole | undefined => (isUserRole(value) ? value : undefined);

export const isFocusModule = (role: UserRole | undefined, moduleId: string): boolean =>
  !!role && ROLE_FOCUS_MODULES[role].includes(moduleId);
