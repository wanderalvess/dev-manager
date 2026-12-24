import React, { useState } from 'react';
import {
  Upload,
  Clock,
  Layers,
  Trash2
} from 'lucide-react';
import {
  HttpCollection,
  HttpRequestItem,
  HttpResponseData
} from '../../../../shared/types';
import { HttpCollectionTreeItem } from './HttpCollectionTreeItem';
import { HttpBadge } from './HttpBadge';
import { SideListAction, SideListHeader, SideListRail, SideListSearch } from '../ui/SideList';
import { useSideListCollapsed } from '../../hooks/app/useSideListCollapsed';
import { LoadState } from '../ui/LoadState';
import { filterHttpCollection, filterHttpHistory } from '../../utils/httpCollectionFilter';

interface HttpSidebarProps {
  collections: HttpCollection[];
  onOpenImportModal: () => void;
  activeRequestId?: string;
  onSelectRequest: (req: HttpRequestItem) => void;
  onNewRequest: (collectionId?: string, folderId?: string) => void;
  /** Falha ao ler as coleções; nunca aparece como "nenhuma coleção". */
  loadError: string | null;
  onRetryLoad: () => void;
  onDeleteRequest: (collectionId: string, requestId: string) => void;
  onDeleteCollection: (id: string) => void;
  onRestoreHistory?: (item: HttpResponseData) => void;
  onClearHistory?: () => void;
  history: HttpResponseData[];
}

export const HttpSidebar: React.FC<HttpSidebarProps> = ({
  collections,
  onOpenImportModal,
  activeRequestId,
  onSelectRequest,
  onNewRequest,
  loadError,
  onRetryLoad,
  onDeleteRequest,
  onDeleteCollection,
  onRestoreHistory,
  onClearHistory,
  history
}) => {
  const [activeTab, setActiveTab] = useState<'collections' | 'history'>('collections');
  const [railed, setRailed] = useSideListCollapsed('http');
  const [search, setSearch] = useState('');
  const [openFolders, setOpenFolders] = useState<Record<string, boolean>>({});

  const isSearching = Boolean(search.trim());
  const visibleCollections = collections.flatMap((collection) => {
    const view = filterHttpCollection(collection, search);
    return view ? [{ collection, view }] : [];
  });
  const visibleHistory = filterHttpHistory(history, search);

  // Pasta nunca tocada começa aberta: o primeiro clique fecha.
  const toggleFolder = (folderId: string) => {
    setOpenFolders((prev) => ({ ...prev, [folderId]: !(prev[folderId] ?? true) }));
  };

  if (railed) {
    const active = collections.flatMap((c) => c.requests).find((r) => r.id === activeRequestId);
    return (
      <SideListRail
        label="Requisições"
        onExpand={() => setRailed(false)}
        onNew={{ label: 'Nova requisição', onClick: () => onNewRequest() }}
        current={active?.name}
      />
    );
  }

  return (
    <div className="w-72 shrink-0 border-r border-border bg-card flex flex-col h-full overflow-hidden text-xs">
      <SideListHeader
        title="Requisições"
        onNew={{ label: 'Nova requisição', onClick: () => onNewRequest() }}
        actions={<SideListAction label="Importar coleção do Postman" icon={<Upload />} onClick={onOpenImportModal} />}
        onCollapse={() => setRailed(true)}
      />
      <div className="p-2 shrink-0 border-b border-border">
        <SideListSearch value={search} onChange={setSearch} placeholder="Filtrar por nome ou URL" />
      </div>

      {/* Abas Coleções vs Histórico */}
      <div className="flex border-b border-border">
        <button
          type="button"
          onClick={() => setActiveTab('collections')}
          className={`flex-1 flex items-center justify-center gap-1 py-1.5 font-medium border-b-2 transition-colors ${
            activeTab === 'collections'
              ? 'border-primary text-primary font-semibold'
              : 'border-transparent text-muted-foreground hover:text-foreground'
          }`}
        >
          <Layers className="w-3 h-3" />
          <span>Coleções ({collections.length})</span>
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('history')}
          className={`flex-1 flex items-center justify-center gap-1 py-1.5 font-medium border-b-2 transition-colors ${
            activeTab === 'history'
              ? 'border-primary text-primary font-semibold'
              : 'border-transparent text-muted-foreground hover:text-foreground'
          }`}
        >
          <Clock className="w-3 h-3" />
          <span>Histórico</span>
        </button>
      </div>

      {/* Conteúdo da Árvore */}
      <div className="flex-1 overflow-y-auto p-1.5 space-y-1">
        {activeTab === 'collections' ? (
          loadError ? (
            <LoadState error={loadError} errorTitle="Não foi possível abrir as coleções" onRetry={onRetryLoad} />
          ) : collections.length === 0 ? (
            <div className="py-8 text-center text-muted-foreground text-xs px-4 leading-relaxed">
              <p className="font-medium text-foreground">Nenhuma coleção ainda.</p>
              <p className="mt-1">
                Clique em <strong className="font-medium text-foreground">Salvar</strong> numa requisição para criar a primeira, ou traga as suas do Postman.
              </p>
              <button
                type="button"
                onClick={onOpenImportModal}
                className="mt-2 text-primary hover:underline font-medium"
              >
                Importar coleção do Postman
              </button>
            </div>
          ) : visibleCollections.length === 0 ? (
            <p className="py-8 px-4 text-center text-xs text-muted-foreground">Nenhuma requisição com “{search.trim()}”.</p>
          ) : (
            visibleCollections.map(({ collection, view }) => (
              <HttpCollectionTreeItem
                key={collection.id}
                collection={collection}
                view={view}
                isSearching={isSearching}
                openFolders={openFolders}
                toggleFolder={toggleFolder}
                activeRequestId={activeRequestId}
                onSelectRequest={onSelectRequest}
                onNewRequest={onNewRequest}
                onDeleteRequest={onDeleteRequest}
                onDeleteCollection={onDeleteCollection}
              />
            ))
          )
        ) : (
          /* Histórico Recente Interativo */
          <div className="space-y-1.5">
            {history.length > 0 && onClearHistory && (
              <div className="flex items-center justify-between px-1 pb-1 mb-1 border-b border-border/40">
                <span className="text-xs font-medium text-muted-foreground">
                  Execuções ({history.length})
                </span>
                <button
                  type="button"
                  onClick={onClearHistory}
                  className="flex items-center gap-1 text-xs text-muted-foreground hover:text-danger transition-colors cursor-pointer"
                  title="Limpar todo o histórico"
                >
                  <Trash2 className="w-2.5 h-2.5" />
                  <span>Limpar</span>
                </button>
              </div>
            )}

            {visibleHistory.length === 0 ? (
              <div className="py-8 px-4 text-center text-muted-foreground text-xs">
                {history.length === 0 ? 'Nenhuma chamada no histórico.' : `Nenhuma chamada com “${search.trim()}”.`}
              </div>
            ) : (
              visibleHistory.map((item) => (
                <button
                  type="button"
                  key={item.id}
                  onClick={() => onRestoreHistory?.(item)}
                  className="block w-full text-left p-2 rounded border border-border/60 bg-background/50 hover:bg-muted/40 transition-colors cursor-pointer focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring"
                  title="Abrir esta chamada de novo"
                >
                  <div className="flex items-center justify-between gap-1">
                    <div className="flex items-center gap-1.5 truncate">
                      {item.requestSnapshot?.method ? (
                        <HttpBadge method={item.requestSnapshot.method} size="sm" />
                      ) : (
                        <span className="font-mono text-xs text-muted-foreground">HTTP</span>
                      )}
                      <span
                        className={`font-mono text-xs font-bold ${
                          item.status >= 200 && item.status < 300 ? 'text-success' : 'text-danger'
                        }`}
                      >
                        {item.status || 'ERR'}
                      </span>
                    </div>
                    <span className="text-xs text-muted-foreground font-mono">{item.durationMs}ms</span>
                  </div>
                  <div className="text-xs text-foreground font-mono truncate mt-1">
                    {item.requestSnapshot?.url || 'URL não gravada'}
                  </div>
                  <div className="text-xs text-muted-foreground/60 truncate mt-0.5">
                    {new Date(item.timestamp).toLocaleTimeString()}
                  </div>
                </button>
              ))
            )}
          </div>
        )}
      </div>
    </div>
  );
};
