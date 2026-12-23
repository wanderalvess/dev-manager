import { HelpCircle, Plug, Settings, type LucideIcon } from 'lucide-react';
import { NAV_THEME_GROUPS } from '../../header/headerNavConfig';

export interface TabInfo {
  /** Nome inteiro, no balão e no leitor de tela. */
  label: string;
  /** Nome curto, escrito na aba. */
  shortLabel: string;
  icon: LucideIcon;
}

// Páginas fora dos grupos do menu também abrem em aba.
const EXTRA_PAGES: Record<string, TabInfo> = {
  integrations: { label: 'Integrações', shortLabel: 'Integrações', icon: Plug },
  settings: { label: 'Configurações', shortLabel: 'Configurações', icon: Settings },
  help: { label: 'Central de Ajuda', shortLabel: 'Ajuda', icon: HelpCircle }
};

const PAGES: Record<string, TabInfo> = {
  ...Object.fromEntries(
    NAV_THEME_GROUPS.flatMap((group) => group.items).map((item) => [
      item.id,
      { label: item.label, shortLabel: item.shortLabel, icon: item.icon }
    ])
  ),
  ...EXTRA_PAGES
};

export const getTabInfo = (id: string): TabInfo | undefined => PAGES[id];
