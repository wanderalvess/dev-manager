import React from 'react';
import type { IssueRunStepProps } from '../stepProps';
import { StepFooter } from '../StepFooter';

// Provisório: etapa 4: executar um caso por vez, com resultado por passo e prints. Quem implementa substitui este arquivo inteiro.
export const RunStep: React.FC<IssueRunStepProps> = ({ run, onBack, onNext }) => (
  <>
    <div className="flex-1 min-h-0 overflow-y-auto px-8 py-5 text-sm text-muted-foreground">Execução de {run.issueKey}: ainda não implementada.</div>
    <StepFooter onBack={onBack} nextLabel="Continuar" onNext={onNext} />
  </>
);
