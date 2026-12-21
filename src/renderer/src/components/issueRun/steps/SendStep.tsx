import React from 'react';
import type { IssueRunStepProps } from '../stepProps';
import { StepFooter } from '../StepFooter';

// Provisório: etapa 5: resumo e envio ao Zephyr e ao Jira. Quem implementa substitui este arquivo inteiro.
export const SendStep: React.FC<IssueRunStepProps> = ({ run, onBack, onNext }) => (
  <>
    <div className="flex-1 min-h-0 overflow-y-auto px-8 py-5 text-sm text-muted-foreground">Envio de {run.issueKey}: ainda não implementada.</div>
    <StepFooter onBack={onBack} nextLabel="Continuar" onNext={onNext} />
  </>
);
