import React from 'react';
import { FolderOpen, FolderPlus, Loader2 } from 'lucide-react';
import type { DocsIndexProgress, DocsIndexStatus } from '../../../../shared/types';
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

const primary =
  'h-10 px-4 bg-primary text-primary-foreground hover:bg-primary/90 rounded-[10px] text-sm font-medium transition-colors inline-flex items-center gap-2 cursor-pointer';
const secondary = 'h-10 px-4 rounded-[10px] border border-border text-sm font-medium text-foreground hover:bg-muted cursor-pointer';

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
    <div className="bg-card rounded-[14px] p-12 text-center flex flex-col items-center gap-3 border border-border">
      <FolderOpen className="w-10 h-10 text-muted-foreground" aria-hidden="true" />
      <div>
        <h2 className="text-base font-semibold text-foreground">{title}</h2>
        <p className="text-sm text-muted-foreground mt-1 max-w-lg">{text}</p>
        {hasSources && !status?.modelDownloaded && (
          <p className="text-xs text-muted-foreground mt-2 max-w-lg">
            Na primeira vez, o Hub baixa cerca de 90 MB para a busca entender o sentido das palavras. Se a rede bloquear, a busca por palavras funciona sozinha.
          </p>
        )}
      </div>
      <div className="flex flex-wrap justify-center gap-2">
        {hasSources && (
          <button type="button" onClick={onIndex} className={primary}>
            {nothingFound ? 'Procurar de novo' : 'Preparar documentos'}
          </button>
        )}
        <button type="button" onClick={onAddFolder} className={hasSources ? secondary : primary}>
          <span className="inline-flex items-center gap-2"><FolderPlus className="w-4 h-4" /> Adicionar pasta</span>
        </button>
        <button type="button" onClick={onOpenSettings} className={secondary}>Usar Confluence, Jira ou Git</button>
      </div>
    </div>
  );
};
