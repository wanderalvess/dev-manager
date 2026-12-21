import React from 'react';
import type { IssueRunStepProps } from '../stepProps';
import { StepFooter } from '../StepFooter';

// Provisório: etapa 2: escolher a versão citada na issue e baixá-la. Quem implementa substitui este arquivo inteiro.
export const VersionStep: React.FC<IssueRunStepProps> = ({ run, onBack, onNext }) => (
  <>
    <div className="flex-1 min-h-0 overflow-y-auto px-8 py-5 text-sm text-muted-foreground">Versão de {run.issueKey}: ainda não implementada.</div>
    <StepFooter onBack={onBack} nextLabel="Continuar" onNext={onNext} />
  </>
);
