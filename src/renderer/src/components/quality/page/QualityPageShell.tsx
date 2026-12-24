import React from 'react';
import type { LucideIcon } from 'lucide-react';
import type { AppPageId } from '../../../utils/appPages';
import { OnboardingTour } from '../../onboarding/OnboardingTour';
import type { TourStep } from '../../onboarding/tourSteps';
import { usePageTour } from '../../onboarding/usePageTour';
import { PageHeader } from '../../ui/PageHeader';

interface QualityPageShellProps {
  /** Id da tela: nome e ícone vêm de `appPages`, e a raiz já traz o espaçamento padrão. */
  page?: AppPageId;
  /** Só para a tela que ainda não informa `page` (Evidências): o conteúdo dela traz o próprio espaçamento. */
  icon?: LucideIcon;
  title?: string;
  description?: React.ReactNode;
  tabs?: React.ReactNode;
  actions?: React.ReactNode;
  /** Tour da página (issue #15): passos e chave de localStorage; sem isso a página não tem tour. */
  tour?: { steps: TourStep[]; storageKey: string };
  children: React.ReactNode;
}

const NO_TOUR_KEY = 'devManager:tour:none';

/** Moldura das páginas de Qualidade: o cabeçalho comum das telas e o tour, quando há um. */
export const QualityPageShell: React.FC<QualityPageShellProps> = ({ page, icon, title, description, tabs, actions, tour, children }) => {
  const pageTour = usePageTour(tour?.storageKey ?? NO_TOUR_KEY);
  return (
    <div className={`h-full w-full flex flex-col overflow-hidden bg-background ${page ? 'gap-3 px-4 py-3 md:px-5 md:py-4' : ''}`}>
      <PageHeader
        page={page}
        icon={icon}
        title={title}
        description={description}
        tabs={tabs}
        actions={actions}
        onOpenTour={tour ? pageTour.open : undefined}
        tourId="qa-page-title"
        className={page ? '' : 'px-4 pt-3 md:px-5 md:pt-4'}
      />
      {children}
      {tour && <OnboardingTour steps={tour.steps} isOpen={pageTour.isOpen} onClose={pageTour.close} storageKey={tour.storageKey} />}
    </div>
  );
};
