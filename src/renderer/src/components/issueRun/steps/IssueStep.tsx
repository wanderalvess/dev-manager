import React from 'react';
import type { IssueRunStepProps } from '../stepProps';
import { StepFooter } from '../StepFooter';

// Provisório: etapa 1: informar a issue, ver o resumo e as subtarefas. Quem implementa substitui este arquivo inteiro.
export const IssueStep: React.FC<IssueRunStepProps> = ({ run, onBack, onNext }) => (
  <>
    <div className="flex-1 min-h-0 overflow-y-auto px-8 py-5 text-sm text-muted-foreground">Issue de {run.issueKey}: ainda não implementada.</div>
    <StepFooter onBack={onBack} nextLabel="Continuar" onNext={onNext} />
  </>
);
