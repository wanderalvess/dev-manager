import React from 'react';
import { ScrollText } from 'lucide-react';
import { LogWatchStatus } from '../../../../shared/types';

interface LogsEmptyStateProps {
  status: LogWatchStatus | null;
  filePath: string;
  hasActiveFilter: boolean;
}

/** Console sem linhas. O console é escuro em todos os temas, por isso as cores são claras e fixas. */
export const LogsEmptyState: React.FC<LogsEmptyStateProps> = ({ status, filePath, hasActiveFilter }) => {
  let title = 'Nenhuma linha ainda';
  let detail: React.ReactNode = 'As linhas novas aparecem aqui assim que forem gravadas no arquivo.';
  if (!status) {
    title = 'Abrindo o arquivo…';
    detail = null;
  } else if (!status.exists) {
    title = 'Arquivo não encontrado';
    detail = (
      <>
        <code className="font-mono text-slate-100 break-all">{filePath}</code>
        <span className="block mt-1">{status.error ?? 'Se o serviço criar o arquivo, o log aparece aqui sozinho.'}</span>
      </>
    );
  } else if (status.error) {
    title = 'Não foi possível ler o arquivo';
    detail = `${status.error}. O Hub tenta de novo quando o arquivo mudar.`;
  } else if (hasActiveFilter) {
    title = 'Nenhuma linha com esses filtros';
    detail = 'Limpe a busca ou volte o nível para Todos.';
  }
  return (
    <div className="h-full flex flex-col items-center justify-center p-8 text-center select-none gap-1.5">
      <ScrollText className="w-10 h-10 mb-1 text-slate-600 stroke-[1.5]" aria-hidden="true" />
      <p className="text-sm font-semibold text-slate-100">{title}</p>
      {detail && <div className="text-xs leading-relaxed text-slate-300 max-w-lg">{detail}</div>}
    </div>
  );
};
