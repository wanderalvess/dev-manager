import React from 'react';
import { DownloadCloud, ExternalLink, RefreshCw, Search } from 'lucide-react';
import type { CcwCatalogItem } from '../../../../shared/types';
import { settingsPath } from '../../utils/settingsPath';
import { UI_BUTTON_CLASS, UI_PRIMARY_BUTTON_CLASS } from '../ui/LoadState';

interface CcwCatalogTabProps {
  catalogItems: CcwCatalogItem[];
  filteredCatalog: CcwCatalogItem[];
  isLoadingCatalog: boolean;
  loaded: boolean;
  catalogSearch: string;
  onCatalogSearchChange: (v: string) => void;
  catalogMessage: string;
  /** Nulo enquanto não se sabe se há cookie salvo. */
  hasCookie: boolean | null;
  onLoadCatalog: () => void;
  onPickRoutine: (rotina: string) => void;
  onNavigateToSettings?: () => void;
}

export const CcwCatalogTab: React.FC<CcwCatalogTabProps> = ({
  catalogItems,
  filteredCatalog,
  isLoadingCatalog,
  loaded,
  catalogSearch,
  onCatalogSearchChange,
  catalogMessage,
  hasCookie,
  onLoadCatalog,
  onPickRoutine,
  onNavigateToSettings
}) => (
  <div className="space-y-3.5">
    <div className="flex flex-wrap items-center justify-between gap-3">
      <p className="text-[13px] text-foreground">
        {hasCookie === false ? (
          <>A árvore pede o cookie da CCW, que fica em {settingsPath('routines')}.</>
        ) : hasCookie ? (
          'Usando o cookie da CCW salvo nas Configurações.'
        ) : (
          'Todas as rotinas publicadas na CCW.'
        )}
      </p>
      <div className="flex flex-wrap items-center gap-2">
        <a href="https://centraldecontrole.pcinformatica.com.br/#/main-suporte/arvore-rotinas" target="_blank" rel="noreferrer" className={UI_BUTTON_CLASS}>
          <ExternalLink className="w-3.5 h-3.5" /> Abrir no site da CCW
        </a>
        {hasCookie === false && onNavigateToSettings ? (
          <button type="button" onClick={onNavigateToSettings} className={UI_PRIMARY_BUTTON_CLASS}>Configurar o cookie</button>
        ) : (
          <button type="button" onClick={onLoadCatalog} disabled={isLoadingCatalog} className={UI_PRIMARY_BUTTON_CLASS}>
            <RefreshCw className={`w-3.5 h-3.5 ${isLoadingCatalog ? 'animate-spin' : ''}`} /> {isLoadingCatalog ? 'Carregando…' : 'Carregar árvore'}
          </button>
        )}
      </div>
    </div>

    {catalogMessage && (
      <div role="alert" className="p-3 rounded-xl bg-danger/10 text-[13px] text-foreground flex flex-wrap items-center justify-between gap-2">
        {catalogMessage}
        {onNavigateToSettings && (
          <button type="button" onClick={onNavigateToSettings} className="shrink-0 underline cursor-pointer">Abrir as Configurações</button>
        )}
      </div>
    )}

    {loaded && catalogItems.length === 0 && !catalogMessage && <p className="py-6 text-center text-[13px] text-muted-foreground">A CCW não devolveu nenhuma rotina.</p>}

    {catalogItems.length > 0 && (
      <div className="space-y-2.5">
        <div className="relative">
          <Search className="w-3.5 h-3.5 text-muted-foreground absolute left-3 top-2.5" />
          <input
            type="search"
            aria-label="Filtrar rotinas na árvore"
            placeholder="Filtrar rotinas na árvore"
            value={catalogSearch}
            onChange={(e) => onCatalogSearchChange(e.target.value)}
            className="w-full bg-card border border-border rounded-xl pl-9 pr-3 py-1.5 text-xs text-foreground font-mono"
          />
        </div>

        {filteredCatalog.length === 0 && <p className="py-6 text-center text-[13px] text-muted-foreground">Nenhuma rotina com este filtro.</p>}
        <div className="max-h-[45vh] overflow-y-auto grid grid-cols-1 @2xl:grid-cols-2 @4xl:grid-cols-3 gap-1.5 content-start pr-1">
          {filteredCatalog.map((item) => (
            <div
              key={item.id}
              className="p-2.5 rounded-xl bg-card border border-border/80 flex items-center justify-between gap-2 hover:border-primary/40 transition-colors"
            >
              <div>
                <div className="flex items-center gap-2">
                  <span className="text-xs font-bold font-mono text-foreground">{item.rotina}</span>
                  <span className="text-2xs font-mono px-1.5 py-0.2 rounded bg-muted text-muted-foreground border border-border">
                    {item.moduloDesc}
                  </span>
                </div>
                <div className="text-2xs text-muted-foreground font-mono mt-0.5 flex gap-2">
                  <span>Corrente: <b>{item.versaoCorrente || 'N/A'}</b></span>
                  {item.versaoNova && <span>Nova: <b>{item.versaoNova}</b></span>}
                </div>
              </div>

              <button
                type="button"
                onClick={() => onPickRoutine(item.rotina)}
                aria-label={`Baixar ${item.rotina}`}
                className="px-2.5 py-1 bg-primary text-primary-foreground hover:bg-primary/90 rounded-lg text-xs font-bold flex items-center gap-1 transition-all cursor-pointer"
              >
                <DownloadCloud className="w-3 h-3" />
                <span>Baixar</span>
              </button>
            </div>
          ))}
        </div>
      </div>
    )}
  </div>
);
