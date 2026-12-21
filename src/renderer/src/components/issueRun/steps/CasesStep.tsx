import React from 'react';
import type { IssueRunStepProps } from '../stepProps';
import { StepFooter } from '../StepFooter';

// Provisório: etapa 3: marcar os casos do Zephyr e confirmar o ciclo. Quem implementa substitui este arquivo inteiro.
export const CasesStep: React.FC<IssueRunStepProps> = ({ run, onBack, onNext }) => (
  <>
    <div className="flex-1 min-h-0 overflow-y-auto px-8 py-5 text-sm text-muted-foreground">Casos de {run.issueKey}: ainda não implementada.</div>
    <StepFooter onBack={onBack} nextLabel="Continuar" onNext={onNext} />
  </>
);
