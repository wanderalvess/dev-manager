import { HelpCircle, Plug, Settings, type LucideIcon } from 'lucide-react';
import type { AppModuleId } from '../../../shared/appModules';
import { NAV_THEME_GROUPS, type NavSubItem } from '../components/header/headerNavConfig';

// Fonte única de nome, ícone, descrição, atalho e termos de busca de cada tela.
// Para mudar um módulo, edite headerNavConfig.ts; as páginas do sistema ficam aqui.

export type SystemPageId = 'integrations' | 'settings' | 'help';
export type AppPageId = AppModuleId | SystemPageId;

export interface AppPage {
  id: string;
  /** Nome único da tela: menu, aba, busca, Ajuda e título da página. */
  label: string;
  /** Nome escrito na aba; igual a `label` quando ele cabe. */
  shortLabel: string;
  icon: LucideIcon;
  description: string;
  shortcut?: string;
  keywords: string[];
}

const toPage = ({ id, label, shortLabel = label, icon, description, shortcut, keywords }: NavSubItem): AppPage => ({
  id,
  label,
  shortLabel,
  icon,
  description,
  shortcut,
  keywords
});

/** Páginas fora dos grupos do menu: sempre disponíveis, não podem ser desligadas. */
export const SYSTEM_PAGES: AppPage[] = [
  {
    id: 'integrations',
    label: 'Integrações',
    icon: Plug,
    description: 'O que está conectado ao Hub e o que falta conectar',
    keywords: ['mcp', 'llm', 'azure devops', 'jira', 'confluence', 'ccw', 'opentelemetry', 'webhooks']
  },
  {
    id: 'settings',
    label: 'Configurações',
    icon: Settings,
    description: 'Caminhos, contas, portas e aparência',
    keywords: ['configurações do sistema', 'preferências', 'opções', 'tokens', 'tema', 'módulos']
  },
  {
    id: 'help',
    label: 'Ajuda',
    icon: HelpCircle,
    description: 'Guias, perguntas frequentes, diagnóstico e atalhos',
    shortcut: 'Alt+H',
    keywords: ['central de ajuda', 'ajuda & diagnósticos', 'faq', 'dúvidas', 'manual', 'atalhos de teclado']
  }
].map(toPage);

/** Todas as telas do Hub, na ordem do menu. */
export const APP_PAGES: AppPage[] = [...NAV_THEME_GROUPS.flatMap((group) => group.items).map(toPage), ...SYSTEM_PAGES];

const PAGES_BY_ID = new Map(APP_PAGES.map((page) => [page.id, page]));

/** Dados da tela; com um id conhecido em tempo de compilação o retorno nunca é `undefined`. */
export function getAppPage(id: AppPageId): AppPage;
export function getAppPage(id: string): AppPage | undefined;
export function getAppPage(id: string): AppPage | undefined {
  return PAGES_BY_ID.get(id);
}
