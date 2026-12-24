import type React from 'react';
import { isModuleEnabled } from '../../../shared/appModules';
import { requestSupportModal } from '../components/support/supportBus';
import { MessageSquareText, RefreshCw } from 'lucide-react';
import { APP_PAGES } from './appPages';

/** O que a busca rápida acha; o botão do topo e o campo dizem o mesmo. */
export const QUICK_SEARCH_HINT = 'Buscar telas, rotinas e repositórios';

export interface QuickLauncherItem {
  id: string;
  category: 'action' | 'routine' | 'repo';
  title: string;
  subtitle?: string;
  badge?: string;
  /** Outros nomes que também acham o item na busca (não aparecem na lista). */
  keywords?: string[];
  icon: React.ElementType;
  onSelect: () => void | Promise<void>;
  isFavorite?: boolean;
  /** Score de relevância fuzzy (maior = melhor). Ausente/0 quando a busca está vazia. */
  score?: number;
  /** Índices do título que casaram com a busca, para highlight. */
  titleMatchIndices?: number[];
}

export interface QuickLauncherActionHandlers {
  onNavigate: (tab: string) => void;
  onRefreshAll: () => void;
  onClose: () => void;
  /** Páginas desligadas nas Configurações não aparecem na busca. */
  disabledModules?: readonly string[];
}

/** Ações globais do sistema: uma por tela, na ordem do menu, mais suporte e recarregar. */
export function buildQuickLauncherActions({
  onNavigate,
  onRefreshAll,
  onClose,
  disabledModules
}: QuickLauncherActionHandlers): QuickLauncherItem[] {
  const navigation: QuickLauncherItem[] = APP_PAGES.filter((page) => isModuleEnabled(page.id, disabledModules)).map((page) => ({
    id: `act-${page.id}`,
    category: 'action',
    title: page.label,
    subtitle: page.description,
    badge: page.shortcut,
    keywords: page.keywords,
    icon: page.icon,
    onSelect: () => {
      onNavigate(page.id);
      onClose();
    }
  }));

  return [
    ...navigation,
    {
      id: 'act-support',
      category: 'action',
      title: 'Suporte e feedback',
      subtitle: 'Abrir chamado: erro, dúvida, sugestão ou feedback',
      icon: MessageSquareText,
      onSelect: () => (onClose(), requestSupportModal())
    },
    {
      id: 'act-refresh',
      category: 'action',
      title: 'Recarregar',
      subtitle: 'Serviços, repositórios e os dados da tela aberta, quando ela permite',
      icon: RefreshCw,
      onSelect: () => {
        onRefreshAll();
        onClose();
      }
    }
  ];
}
