import React from 'react';
import { ArrowRight, Workflow } from 'lucide-react';
import { getAppPage } from '../../../utils/appPages';
import { HELP_OVERVIEW_STEPS } from '../../../utils/helpOverviewSteps';
import { HelpOverviewSectionHeader } from './HelpOverviewSectionHeader';

interface HelpOverviewWorkflowProps {
  onNavigate?: (tab: string) => void;
}

export const HelpOverviewWorkflow: React.FC<HelpOverviewWorkflowProps> = ({ onNavigate }) => (
  <section className="cockpit-panel rounded-[14px] p-5 border border-border shadow-xs space-y-3.5">
    <HelpOverviewSectionHeader icon={Workflow} title="Um dia de desenvolvimento" />

    <ol className="m-0 p-0 list-none grid grid-cols-1 md:grid-cols-3 lg:grid-cols-5 gap-3">
      {HELP_OVERVIEW_STEPS.map((step, index) => (
        <li key={step.navTarget} className="p-4 rounded-xl bg-card/60 border border-border flex flex-col gap-2">
          <h4 className="flex items-center gap-2 text-xs font-bold text-foreground">
            <span className="w-6 h-6 rounded-lg bg-primary/10 text-primary flex items-center justify-center shrink-0">{index + 1}</span>
            {step.title}
          </h4>
          <p className="flex-1 text-xs text-muted-foreground leading-relaxed">{step.description}</p>
          {onNavigate && (
            <button
              type="button"
              onClick={() => onNavigate(step.navTarget)}
              className="self-start text-xs text-primary font-semibold flex items-center gap-1 hover:underline cursor-pointer"
            >
              Abrir {getAppPage(step.navTarget).label} <ArrowRight className="w-3 h-3" />
            </button>
          )}
        </li>
      ))}
    </ol>
  </section>
);
