import React from 'react';
import {
  Folder,
  FolderOpen,
  Plus,
  ChevronRight,
  ChevronDown,
  Trash2
} from 'lucide-react';
import { HttpCollection, HttpRequestItem } from '../../../../shared/types';
import type { HttpCollectionView } from '../../utils/httpCollectionFilter';
import { HttpBadge } from './HttpBadge';

interface HttpCollectionTreeItemProps {
  collection: HttpCollection;
  /** O que mostrar da coleção com a busca atual. */
  view: HttpCollectionView;
  /** Com busca digitada, as pastas com resultado ficam abertas. */
  isSearching: boolean;
  openFolders: Record<string, boolean>;
  toggleFolder: (folderId: string) => void;
  activeRequestId?: string;
  onSelectRequest: (req: HttpRequestItem) => void;
  onNewRequest: (collectionId: string) => void;
  onDeleteRequest: (collectionId: string, requestId: string) => void;
  onDeleteCollection: (id: string) => void;
}

const REVEALED_ACTION =
  'opacity-0 group-hover:opacity-100 group-focus-within:opacity-100 p-0.5 rounded text-muted-foreground transition-opacity cursor-pointer focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring';
const ROW_BUTTON = 'min-w-0 flex-1 flex items-center gap-1.5 text-left cursor-pointer rounded focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring';

const RequestRow: React.FC<{
  request: HttpRequestItem;
  isActive: boolean;
  onSelect: () => void;
  onDelete: () => void;
}> = ({ request, isActive, onSelect, onDelete }) => (
  <div
    className={`flex items-center justify-between gap-1 px-1.5 py-1 rounded transition-colors group ${
      isActive ? 'bg-primary/20 text-primary font-medium' : 'hover:bg-muted/50 text-foreground'
    }`}
  >
    <button type="button" onClick={onSelect} aria-current={isActive ? 'true' : undefined} title={request.url} className={ROW_BUTTON}>
      <HttpBadge method={request.method} size="sm" />
      <span className="truncate">{request.name}</span>
    </button>
    <button
      type="button"
      onClick={onDelete}
      className={`${REVEALED_ACTION} hover:text-danger`}
      title="Excluir requisição"
      aria-label={`Excluir a requisição ${request.name}`}
    >
      <Trash2 className="w-3 h-3" />
    </button>
  </div>
);

export const HttpCollectionTreeItem: React.FC<HttpCollectionTreeItemProps> = ({
  collection: col,
  view,
  isSearching,
  openFolders,
  toggleFolder,
  activeRequestId,
  onSelectRequest,
  onNewRequest,
  onDeleteRequest,
  onDeleteCollection
}) => {
  const renderRequest = (request: HttpRequestItem) => (
    <RequestRow
      key={request.id}
      request={request}
      isActive={request.id === activeRequestId}
      onSelect={() => onSelectRequest(request)}
      onDelete={() => onDeleteRequest(col.id, request.id)}
    />
  );

  return (
    <div className="mb-2">
      {/* Nome da Coleção */}
      <div className="flex items-center justify-between px-2 py-1 rounded hover:bg-muted/40 font-semibold text-foreground group">
        <span className="truncate">{col.name}</span>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => onNewRequest(col.id)}
            className={`${REVEALED_ACTION} hover:text-primary`}
            title="Adicionar requisição à coleção"
            aria-label={`Adicionar requisição à coleção ${col.name}`}
          >
            <Plus className="w-3 h-3" />
          </button>
          <button
            type="button"
            onClick={() => onDeleteCollection(col.id)}
            className={`${REVEALED_ACTION} hover:text-danger`}
            title="Excluir coleção"
            aria-label={`Excluir a coleção ${col.name}`}
          >
            <Trash2 className="w-3 h-3" />
          </button>
        </div>
      </div>

      {/* Pastas da Coleção */}
      {view.folders.map(({ folder, requests }) => {
        const isOpen = isSearching || (openFolders[folder.id] ?? true);
        return (
          <div key={folder.id} className="ml-2 mt-0.5">
            <button
              type="button"
              onClick={() => toggleFolder(folder.id)}
              aria-expanded={isOpen}
              className="w-full flex items-center justify-between px-1.5 py-1 rounded cursor-pointer hover:bg-muted/30 text-muted-foreground hover:text-foreground focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring"
            >
              <span className="flex items-center gap-1 min-w-0">
                {isOpen ? <ChevronDown className="w-3 h-3 shrink-0" /> : <ChevronRight className="w-3 h-3 shrink-0" />}
                {isOpen ? <FolderOpen className="w-3.5 h-3.5 shrink-0 text-warning" /> : <Folder className="w-3.5 h-3.5 shrink-0 text-warning" />}
                <span className="truncate font-medium">{folder.name}</span>
              </span>
              <span className="text-xs text-muted-foreground">{requests.length}</span>
            </button>

            {isOpen && <div className="ml-3 mt-0.5 space-y-0.5 border-l border-border/40 pl-1.5">{requests.map(renderRequest)}</div>}
          </div>
        );
      })}

      {/* Requisições na raiz da Coleção */}
      <div className="ml-2 mt-0.5 space-y-0.5">{view.rootRequests.map(renderRequest)}</div>
    </div>
  );
};
