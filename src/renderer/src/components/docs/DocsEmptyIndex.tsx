import React from 'react';
import { FolderOpen, FolderPlus, Loader2 } from 'lucide-react';
import type { DocsIndexProgress, DocsIndexStatus } from '../../../../shared/types';
import { EmptyState, UI_BUTTON_CLASS, UI_PRIMARY_BUTTON_CLASS } from '../ui/LoadState';
import { DocsIndexProgressBar } from './DocsIndexProgressBar';

interface DocsEmptyIndexProps {
  status: DocsIndexStatus | null;
  hasSources: boolean;
  isIndexing: boolean;
  progress: DocsIndexProgress | null;
  onAddFolder: () => void;
  onIndex: () => void;
  onOpenSettings: () => void;
}

/** Tela sem documentos: diz qual é o próximo passo, com o botão dele aqui mesmo. */
export const DocsEmptyIndex: React.FC<DocsEmptyIndexProps> = ({ status, hasSources, isIndexing, progress, onAddFolder, onIndex, onOpenSettings }) => {
  if (isIndexing) {
    return (
      <div className="bg-card rounded-[14px] p-8 border border-border" role="status">
        <div className="flex items-center gap-2 text-sm font-semibold text-foreground">
          <Loader2 className="w-4 h-4 animate-spin text-primary" /> Preparando os seus documentos…
        </div>
        {progress && <DocsIndexProgressBar progress={progress} />}
      </div>
    );
  }

  const nothingFound = hasSources && !!status?.lastIndexedAt;
  const title = !hasSources ? 'Comece adicionando uma pasta' : nothingFound ? 'Nenhum documento encontrado' : 'Falta preparar os documentos';
  const text = !hasSources
    ? 'O Hub lê os arquivos .md, .txt, .pdf e .docx da pasta e das subpastas. Eles continuam onde estão.'
    : nothingFound
      ? 'As fontes configuradas não têm arquivos .md, .txt, .pdf ou .docx. Coloque arquivos nelas ou adicione outra pasta.'
      : 'As fontes já estão configuradas. Prepare os documentos para ler, buscar e perguntar.';

  return (
    <EmptyState
      icon={FolderOpen}
      title={title}
      description={
        <>
          {text}
          {hasSources && !status?.modelDownloaded && (
            <span className="block mt-2">
              Na primeira vez, o Hub baixa cerca de 90 MB para a busca entender o sentido das palavras. Se a rede bloquear, a busca por palavras funciona sozinha.
            </span>
          )}
        </>
      }
      action={
        <>
          {hasSources && (
            <button type="button" onClick={onIndex} className={UI_PRIMARY_BUTTON_CLASS}>
              {nothingFound ? 'Procurar de novo' : 'Preparar documentos'}
            </button>
          )}
          <button type="button" onClick={onAddFolder} className={hasSources ? UI_BUTTON_CLASS : UI_PRIMARY_BUTTON_CLASS}>
            <FolderPlus className="w-4 h-4" /> Adicionar pasta
          </button>
          <button type="button" onClick={onOpenSettings} className={UI_BUTTON_CLASS}>Usar Confluence, Jira ou Git</button>
        </>
      }
    />
  );
};
