import { NAV_THEME_GROUPS } from '../components/header/headerNavConfig';
import { APP_PAGES, type AppPage } from './appPages';

/** Telas explicadas no Guia dos módulos: tudo que está em `appPages`, menos as Configurações e a própria Ajuda. */
export const HELP_OVERVIEW_MODULES: AppPage[] = APP_PAGES.filter((page) => page.id !== 'settings' && page.id !== 'help');

const QA_PAGES = new Set<string>(NAV_THEME_GROUPS.find((group) => group.id === 'qa')?.items.map((page) => page.id));

/** Cartão do grupo Qualidade, que explica todas as telas dele. */
export const HELP_QA_CARD_ID = 'help-module-qa';

/** `id` do cartão que explica a tela no Guia dos módulos. */
export const helpModuleCardId = (pageId: string): string => (QA_PAGES.has(pageId) ? HELP_QA_CARD_ID : `help-module-${pageId}`);

/** Nome, resumo e nomes antigos de cada tela, para o índice de busca da Ajuda. */
export function getModuleSearchSources(): { id: string; title: string; description: string; keywords: string[] }[] {
  return HELP_OVERVIEW_MODULES.map(({ id, label, description, keywords }) => ({ id, title: label, description, keywords }));
}
