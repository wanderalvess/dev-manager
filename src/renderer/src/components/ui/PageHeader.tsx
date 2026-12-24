import React from 'react';
import type { LucideIcon } from 'lucide-react';
import { getAppPage } from '../../utils/appPages';
import { HexIcon } from './HexIcon';
import { PageTourButton } from './PageTourButton';

// Escala tipográfica de títulos: página = text-lg (h1), seção = text-sm (h2/h3), subtítulo = text-xs.
export const PAGE_TITLE_CLASS = 'text-lg font-bold text-foreground tracking-tight';
export const SECTION_TITLE_CLASS = 'text-sm font-semibold text-foreground';

interface PageHeaderProps {
  /** Id da tela: nome e ícone vêm de `utils/appPages`, iguais aos do menu, da aba e da busca. */
  page?: string;
  /** Só para cabeçalho que não é de uma tela do menu. */
  title?: React.ReactNode;
  icon?: LucideIcon;
  /** Resumo vivo da tela em uma linha ("16 repositórios · 8 com alterações"); não repita o que o nome já diz. */
  description?: React.ReactNode;
  /** Estado curto ao lado do nome (Online, Pausado). */
  status?: React.ReactNode;
  /** Abas ou seletor de modo da tela, entre o nome e as ações. */
  tabs?: React.ReactNode;
  /** Ações da tela; a principal é a última. */
  actions?: React.ReactNode;
  onOpenTour?: () => void;
  /** Atributo `data-tour` do cabeçalho, quando o tour da tela aponta para ele. */
  tourId?: string;
  className?: string;
}

/** Cabeçalho de toda tela: mesma altura, nome no mesmo lugar, tour e ações sempre à direita nessa ordem. */
export const PageHeader: React.FC<PageHeaderProps> = ({
  page,
  title,
  icon,
  description,
  status,
  tabs,
  actions,
  onOpenTour,
  tourId,
  className = ''
}) => {
  const info = page ? getAppPage(page) : undefined;
  const Icon = icon ?? info?.icon;
  return (
    <header data-tour={tourId} className={`shrink-0 min-h-10 flex flex-wrap items-center gap-x-4 gap-y-2 ${className}`}>
      <div className="flex items-center gap-3 min-w-0">
        {Icon && <HexIcon icon={Icon} />}
        <div className="min-w-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <h1 className={`${PAGE_TITLE_CLASS} leading-6 truncate`}>{title ?? info?.label}</h1>
            {status}
          </div>
          {description && <div className="text-xs leading-4 text-muted-foreground">{description}</div>}
        </div>
      </div>
      {tabs && <div className="min-w-0">{tabs}</div>}
      {(actions || onOpenTour) && (
        <div className="ml-auto flex flex-wrap items-center justify-end gap-2">
          {onOpenTour && <PageTourButton onClick={onOpenTour} />}
          {actions}
        </div>
      )}
    </header>
  );
};
