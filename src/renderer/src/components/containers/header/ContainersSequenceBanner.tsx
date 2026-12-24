import React from 'react';
import { RotateCw } from 'lucide-react';
import type { SequenceProgress } from '../../../hooks/containers/useContainerSequenceProgress';

/** Andamento de uma sequência (subir ou parar grupo, ambiente ou seleção), mostrado só enquanto ela roda. */
export const ContainersSequenceBanner: React.FC<{ progress: SequenceProgress }> = ({ progress }) => {
  const { currentName, index, total, waitingSeconds, message } = progress;
  const wait = message || (waitingSeconds && waitingSeconds > 0 ? `aguardando ${waitingSeconds}s antes do próximo` : '');
  return (
    <div role="status" className="shrink-0 p-3 bg-success/10 border border-success/30 rounded-xl flex items-center gap-2.5 text-xs">
      <RotateCw className="w-4 h-4 animate-spin text-success shrink-0" />
      <p className="min-w-0">
        <span className="font-semibold text-foreground">
          Etapa {index} de {total}: <span className="font-mono">{currentName}</span>
        </span>
        {wait && <span className="text-muted-foreground"> · {wait}</span>}
      </p>
    </div>
  );
};
