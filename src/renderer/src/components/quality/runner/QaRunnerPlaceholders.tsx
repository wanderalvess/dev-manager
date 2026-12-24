import React from 'react';
import { Check, Circle, RefreshCw } from 'lucide-react';
import type { QaRegressionTemplate } from '../../../../../shared/types';

interface QaRunnerIdleStateProps {
  selectedTemplate: QaRegressionTemplate | null;
  variablesCount: number;
  hasConnection: boolean;
}

const SetupStep: React.FC<{ done: boolean; optional?: boolean; children: React.ReactNode }> = ({
  done,
  optional,
  children
}) => (
  <li className="flex items-start gap-2">
    {done ? (
      <Check className="w-3.5 h-3.5 text-success shrink-0 mt-0.5" />
    ) : (
      <Circle className={`w-3.5 h-3.5 shrink-0 mt-0.5 ${optional ? 'text-muted-foreground/60' : 'text-warning'}`} />
    )}
    <div className={done ? 'text-foreground' : ''}>{children}</div>
  </li>
);

/** Antes da primeira execução: o que falta preencher. O botão de executar fica só na barra. */
export const QaRunnerIdleState: React.FC<QaRunnerIdleStateProps> = ({ selectedTemplate, variablesCount, hasConnection }) => (
  <div className="flex-1 flex flex-col items-center justify-center p-8">
    <div className="max-w-md w-full space-y-3">
      <h2 className="text-sm font-semibold text-foreground">Antes de executar</h2>
      <ol className="space-y-2.5 text-xs text-muted-foreground">
        <SetupStep done={hasConnection}>
          {hasConnection ? 'Conexão Oracle escolhida.' : 'Escolha uma conexão Oracle no campo Banco.'}
        </SetupStep>
        <SetupStep done={!!selectedTemplate}>
          {selectedTemplate ? (
            <>
              Template <b>{selectedTemplate.name}</b>.
            </>
          ) : (
            'Escolha um template.'
          )}
        </SetupStep>
        <SetupStep done={variablesCount > 0} optional>
          {variablesCount > 0
            ? `${variablesCount} ${variablesCount === 1 ? 'variável preenchida' : 'variáveis preenchidas'}.`
            : 'Opcional: cole o payload à esquerda para preencher as variáveis.'}
        </SetupStep>
      </ol>
    </div>
  </div>
);

export const QaRunnerRunningState: React.FC = () => (
  <div role="status" className="flex-1 flex flex-col items-center justify-center gap-2 p-8 text-center">
    <RefreshCw className="w-6 h-6 text-primary animate-spin" />
    <p className="text-sm font-semibold text-foreground">Validando...</p>
    <p className="text-xs text-muted-foreground max-w-sm">Consultando o Oracle e conferindo cada coluna.</p>
  </div>
);
