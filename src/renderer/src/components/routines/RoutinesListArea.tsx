import React, { useState } from 'react';
import { DownloadCloud, FolderOpen, Layers, Play, RefreshCw, Search, Settings, Star } from 'lucide-react';
import type { RoutineItem } from '../../../../shared/types';
import { buildModuleOptions, filterRoutines, isAzureRoutineName, splitFavorites, type CcwInitialTab } from '../../utils/routinesPageUtils';
import type { RoutinesFolderState } from '../../hooks/routines/useMappedPrograms';
import { showToast } from '../ToastHost';
import { EmptyState, LoadState } from '../ui/LoadState';
import { AREA_GRID, FIELD_CLASS, LIST_HEAD_CLASS, Note, PANEL_CLASS, PRIMARY_CLASS, rowClass, SECONDARY_CLASS, Segmented, TOOLBAR_CLASS } from './areaUi';
import type { LaunchAction, TrailInput } from '../../utils/launchTrail';
import { RoutineDetail } from './RoutineDetail';

interface RoutinesListAreaProps {
  routines: RoutineItem[];
  appPath: string;
  folderState: RoutinesFolderState;
  isLoading: boolean;
  loadError: string | null;
  runningId: string | null;
  launchOf: (routine: RoutineItem) => Omit<TrailInput, 'fileName'>;
  onLaunchAction: (action: Exclude<LaunchAction, 'version'>, routine: RoutineItem) => void;
  onRefresh: () => void;
  onToggleFavorite: (id: string) => void;
  onLaunch: (routine: RoutineItem) => void;
  onInspect: (routine: RoutineItem) => void;
  onOpenCcwModal: (routineName?: string, tab?: CcwInitialTab) => void;
  onNavigateToSettings?: () => void;
}

const GRID = 'grid grid-cols-[1.75rem_minmax(0,1fr)_5.5rem_2.25rem] @3xl:grid-cols-[1.75rem_minmax(0,1fr)_7rem_9rem_7rem_6rem]';

const EMPTY_FOLDER = {
  unset: { title: 'Falta a pasta das rotinas', description: 'Informe onde ficam os executáveis do WinThor neste computador, por exemplo P:\\.' },
  missing: { title: 'A pasta das rotinas não foi encontrada', description: 'Ela foi movida ou a unidade de rede está desconectada. Confira o caminho nas Configurações.' },
  ok: { title: 'Nenhuma rotina na pasta', description: 'Confira se a pasta configurada é a dos executáveis do WinThor.' }
};

/** Rotinas da pasta configurada: abrir, favoritar e, no detalhe, atualizar ou voltar uma versão. */
export const RoutinesListArea: React.FC<RoutinesListAreaProps> = ({ routines, appPath, folderState, isLoading, loadError, runningId, launchOf, onLaunchAction, onRefresh, onToggleFavorite, onLaunch, onInspect, onOpenCcwModal, onNavigateToSettings }) => {
  const [search, setSearch] = useState('');
  const [module, setModule] = useState('TODOS');
  const [onlyFavorites, setOnlyFavorites] = useState(false);
  const [selectedPath, setSelectedPath] = useState<string | null>(null);
  // Baixando ou restaurando: trocar de rotina perderia o resultado na tela
  const [detailBusy, setDetailBusy] = useState(false);

  const { favoriteRoutines, otherRoutines } = splitFavorites(filterRoutines(routines, search, module));
  const visible = onlyFavorites ? favoriteRoutines : [...favoriteRoutines, ...otherRoutines];
  // Durante uma operação a rotina escolhida fica, mesmo que o filtro a esconda
  const selected = routines.find((r) => r.fullPath === selectedPath && (detailBusy || visible.includes(r))) ?? visible[0];

  const select = (routine: RoutineItem) => {
    if (detailBusy && routine.fullPath !== selected?.fullPath) {
      showToast('Aguarde a operação desta rotina terminar.', 'info');
      return;
    }
    setSelectedPath(routine.fullPath);
  };

  return (
    // Sem rotina na pasta não há o que detalhar: a lista usa a largura toda
    <div className={routines.length > 0 ? AREA_GRID : 'flex-1 min-h-0 grid grid-cols-1'}>
      <section className={PANEL_CLASS} aria-label="Rotinas da pasta">
        <div className={TOOLBAR_CLASS}>
          <div className="relative flex-1 min-w-44" data-tour="busca-rotina">
            <Search className="w-4 h-4 text-muted-foreground absolute left-3 top-2.5" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              aria-label="Buscar rotina"
              placeholder="Número ou nome"
              className={`${FIELD_CLASS} w-full pl-9`}
            />
          </div>
          <Segmented
            label="Quais rotinas"
            value={onlyFavorites ? 'fav' : 'all'}
            options={[{ id: 'all', label: `Todas (${routines.length})` }, { id: 'fav', label: 'Favoritas' }]}
            onChange={(v) => setOnlyFavorites(v === 'fav')}
          />
          <select data-tour="filtro-modulo" aria-label="Módulo" value={module} onChange={(e) => setModule(e.target.value)} className={`${FIELD_CLASS} px-2`}>
            {buildModuleOptions(routines).map((m) => (
              <option key={m} value={m}>{m === 'TODOS' ? 'Todos os módulos' : m}</option>
            ))}
          </select>
          <button type="button" onClick={() => onOpenCcwModal(undefined, 'download')} className={SECONDARY_CLASS} title="Baixar uma rotina que ainda não está na pasta (CCW, Azure, arquivo ou árvore da CCW)">
            <DownloadCloud className="w-4 h-4" /> Baixar outra
          </button>
          <button type="button" onClick={() => onOpenCcwModal(undefined, 'batch')} className={SECONDARY_CLASS} title="Atualizar as favoritas, um módulo ou uma lista de rotinas pela CCW">
            <Layers className="w-4 h-4" /> Atualizar várias
          </button>
          <button type="button" data-tour="atualizar-catalogo" onClick={onRefresh} disabled={isLoading} className={SECONDARY_CLASS} title="Reler a pasta das rotinas" aria-label="Reler pasta">
            <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin' : ''}`} />
          </button>
        </div>
        {loadError && visible.length > 0 && (
          <Note tone="danger" role="alert">Não consegui reler a pasta; a lista é a da última leitura. {loadError}</Note>
        )}
        <div className="@container flex-1 min-h-0 overflow-y-auto" data-tour="rotinas-favoritas">
          <div className={`${GRID} ${LIST_HEAD_CLASS} items-center gap-3 px-3.5`}>
            <span />
            <span>Rotina</span>
            <span className="hidden @3xl:block">Módulo</span>
            <span>Instalada</span>
            <span className="hidden @3xl:block">Atualiza por</span>
            <span />
          </div>
          {visible.length === 0 && (
            <LoadState
              loading={isLoading || (folderState === 'loading' && routines.length === 0)}
              loadingLabel="Lendo a pasta das rotinas…"
              error={loadError ?? (folderState === 'error' && routines.length === 0 ? 'As Configurações não responderam.' : null)}
              errorTitle="Não consegui ler a pasta das rotinas"
              onRetry={onRefresh}
            >
              {routines.length > 0 ? (
                <EmptyState
                  title={onlyFavorites && !search ? 'Nenhuma favorita' : 'Nenhuma rotina com estes filtros'}
                  description={onlyFavorites && !search ? 'Clique na estrela de uma rotina para marcá-la.' : undefined}
                />
              ) : (
                <EmptyState
                  icon={FolderOpen}
                  {...EMPTY_FOLDER[folderState === 'unset' || folderState === 'missing' ? folderState : 'ok']}
                  action={
                    onNavigateToSettings && (
                      <button type="button" onClick={onNavigateToSettings} className={PRIMARY_CLASS}>
                        <Settings className="w-3.5 h-3.5" /> Configurar a pasta
                      </button>
                    )
                  }
                />
              )}
            </LoadState>
          )}
          <ul>
            {visible.map((r) => (
              <li key={r.fullPath} className={`${GRID} ${rowClass(selected?.fullPath === r.fullPath)} [content-visibility:auto] [contain-intrinsic-size:auto_3rem]`}>
                <button
                  type="button"
                  data-tour="favoritar-rotina"
                  onClick={() => onToggleFavorite(r.id)}
                  aria-pressed={r.isFavorite}
                  aria-label={r.isFavorite ? `Tirar ${r.name} dos favoritos` : `Marcar ${r.name} como favorita`}
                  className="h-7 w-7 inline-flex items-center justify-center rounded-lg text-muted-foreground hover:text-warning cursor-pointer"
                >
                  <Star className={`w-4 h-4 ${r.isFavorite ? 'text-warning fill-warning' : ''}`} />
                </button>
                <button type="button" onClick={() => select(r)} aria-current={selected?.fullPath === r.fullPath} title={r.fullPath} className="min-w-0 text-left truncate font-mono font-semibold text-foreground cursor-pointer">
                  {r.name}
                </button>
                <span className="hidden @3xl:block truncate text-xs text-muted-foreground">{r.module}</span>
                <span className="truncate font-mono text-xs text-foreground">{r.fileVersion ?? <span className="font-sans text-muted-foreground">sem versão</span>}</span>
                <span className="hidden @3xl:block text-xs text-muted-foreground">{isAzureRoutineName(r.name) ? 'CCW, Azure' : 'CCW'}</span>
                <button type="button" data-tour="executar-rotina" onClick={() => { select(r); onLaunch(r); }} disabled={runningId === r.id || detailBusy} className={`${SECONDARY_CLASS} h-8 px-0 @3xl:px-2.5`} aria-label={`Abrir ${r.name}`} title={`Abrir ${r.name}`}>
                  {runningId === r.id ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <Play className="w-3.5 h-3.5" />}
                  <span className="hidden @3xl:inline">{runningId === r.id ? 'Abrindo' : 'Abrir'}</span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      </section>
      {routines.length > 0 && (
        <aside className={PANEL_CLASS} aria-label="Rotina escolhida">
          {selected ? (
            <RoutineDetail
              key={selected.fullPath}
              routine={selected}
              appPath={appPath}
              launch={launchOf(selected)}
              onLaunchAction={onLaunchAction}
              onLaunch={onLaunch}
              onInspect={onInspect}
              onChanged={onRefresh}
              onBusyChange={setDetailBusy}
              onNavigateToSettings={onNavigateToSettings}
            />
          ) : (
            <EmptyState title="Nenhuma rotina escolhida" />
          )}
        </aside>
      )}
    </div>
  );
};
