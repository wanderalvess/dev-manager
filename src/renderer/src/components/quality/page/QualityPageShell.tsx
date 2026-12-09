import React from 'react';
import { Sparkles, type LucideIcon } from 'lucide-react';
import { OnboardingTour } from '../../onboarding/OnboardingTour';
import type { TourStep } from '../../onboarding/tourSteps';
import { usePageTour } from '../../onboarding/usePageTour';

interface QualityPageShellProps {
  icon: LucideIcon;
  title: string;
  description: string;
  /** Tour da página (issue #15): passos e chave de localStorage; sem isso a página não tem tour. */
  tour?: { steps: TourStep[]; storageKey: string };
  children: React.ReactNode;
}

const NO_TOUR_KEY = 'devManager:tour:none';

// Moldura comum das páginas de Qualidade: título e descrição da própria página, e o tour quando há um.
export const QualityPageShell: React.FC<QualityPageShellProps> = ({ icon: Icon, title, description, tour, children }) => {
  const pageTour = usePageTour(tour?.storageKey ?? NO_TOUR_KEY);
  return (
    <div className="h-full flex flex-col overflow-hidden bg-background">
      <div className="border-b border-border bg-card px-4 py-2 md:px-5 flex items-center gap-2.5 shrink-0">
        <Icon className="w-5 h-5 text-muted-foreground shrink-0" />
        <div data-tour="qa-page-title" title={description}>
          <h1 className="text-lg font-bold text-foreground tracking-tight leading-tight">{title}</h1>
          <p className="sr-only">{description}</p>
        </div>
        {tour && (
          <button
            type="button"
            onClick={pageTour.open}
            className="ml-auto p-1 rounded text-muted-foreground hover:text-primary hover:bg-muted transition cursor-pointer"
            title="Rever o tour guiado desta página"
            aria-label="Rever o tour guiado desta página"
          >
            <Sparkles className="w-4 h-4" />
          </button>
        )}
      </div>
      {children}
      {tour && <OnboardingTour steps={tour.steps} isOpen={pageTour.isOpen} onClose={pageTour.close} storageKey={tour.storageKey} />}
    </div>
  );
};
