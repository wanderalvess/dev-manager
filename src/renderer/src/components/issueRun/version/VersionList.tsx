import React, { useEffect, useState } from 'react';
import { ChevronRight, Info, Loader2, RefreshCw } from 'lucide-react';
import type { JiraIssueVersionsResult, JiraVersionMention } from '../../../../../shared/types';
import { MentionGroups } from './MentionGroups';
import {
  availableFilters,
  filterLabel,
  filterMentions,
  hasBranches,
  mentionKey,
  type BranchFilter
} from '../../../utils/issueRunVersion';

interface VersionListProps {
  result: JiraIssueVersionsResult | null;
  mentions: JiraVersionMention[];
  /** Achadas fora do escopo da issue; ficam recolhidas. */
  others: JiraVersionMention[];
  loading: boolean;
  pickedKey: string | null;
  disabled: boolean;
  onPick: (m: JiraVersionMention) => void;
  onReload: () => void;
  /** Abre Configurações › Azure, onde ficam os ciclos de cada branch. */
  onOpenSettings?: () => void;
}

/** Versões citadas na issue (e nas subtarefas/vinculadas), agrupadas por rotina e com filtro por branch. */
export const VersionList: React.FC<VersionListProps> = ({ result, mentions, others, loading, pickedKey, disabled, onPick, onReload, onOpenSettings }) => {
  const [filter, setFilter] = useState<BranchFilter>('all');
  const filters = availableFilters(mentions);
  const branched = hasBranches(mentions);
  const [showOthers, setShowOthers] = useState(false);
  const list = { branched, pickedKey, disabled, onPick };

  useEffect(() => setFilter('all'), [result]);
  // Abre sozinha se a versão gravada no fluxo é uma delas: a escolha não pode ficar escondida
  useEffect(() => {
    if (pickedKey && others.some((m) => mentionKey(m) === pickedKey)) setShowOthers(true);
  }, [others, pickedKey]);

  return (
    <div className="flex flex-col min-h-0 flex-1">
      <div className="flex items-center justify-between gap-3 mb-3">
        <h2 className="text-base font-semibold text-foreground">Versões citadas na issue</h2>
        <div className="flex items-center gap-2">
          {filters.length > 1 && (
            <div className="flex flex-wrap gap-1.5" role="group" aria-label="Filtrar versões por branch">
              {filters.map((f) => (
                <button
                  key={f}
                  type="button"
                  onClick={() => setFilter(f)}
                  className={`px-3 py-1 rounded-full text-xs font-medium border cursor-pointer transition-colors ${
                    filter === f ? 'bg-primary/10 border-primary text-foreground' : 'border-border text-muted-foreground hover:bg-muted/40'
                  }`}
                >
                  {filterLabel(f)}
                </button>
              ))}
            </div>
          )}
          <button
            type="button"
            onClick={onReload}
            disabled={loading}
            title="Buscar de novo no Jira"
            aria-label="Buscar de novo no Jira"
            className="p-1.5 rounded-lg border border-border text-muted-foreground hover:bg-muted cursor-pointer disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      {loading && (
        <p className="text-sm text-muted-foreground flex items-center gap-2">
          <Loader2 className="w-4 h-4 animate-spin" /> Lendo a issue e as subtarefas no Jira…
        </p>
      )}
      {!loading && result && !result.success && (
        <p className="text-sm text-danger" role="alert">
          {result.message || result.error || 'Não foi possível consultar o Jira.'}
        </p>
      )}
      {!loading && result?.success && result.message && <p className="text-xs text-muted-foreground mb-2">{result.message}</p>}
      {!loading && result?.success && mentions.length === 0 && (
        <p className="text-sm text-muted-foreground">Nenhuma versão citada na issue. Digite a versão ao lado, se souber qual testar.</p>
      )}

      {!loading && mentions.length > 0 && !branched && (
        <div className="mb-3 px-3 py-2 rounded-xl bg-info/10 text-sm text-foreground flex items-center gap-2">
          <Info className="w-4 h-4 shrink-0 text-info" aria-hidden />
          <span className="flex-1">Configure os ciclos para ver qual versão é Master, Desenvolvimento e Suporte.</span>
          {onOpenSettings && (
            <button type="button" onClick={onOpenSettings} className="shrink-0 font-medium text-primary hover:underline cursor-pointer">
              Configurar ciclos
            </button>
          )}
        </div>
      )}

      <div className="flex-1 min-h-0 overflow-y-auto space-y-4">
        <MentionGroups {...list} mentions={filterMentions(mentions, filter)} />
        {!loading && others.length > 0 && (
          <div className="space-y-3">
            <button
              type="button"
              aria-expanded={showOthers}
              onClick={() => setShowOthers((open) => !open)}
              className="flex items-center gap-1.5 text-sm font-medium text-muted-foreground hover:text-foreground cursor-pointer"
            >
              <ChevronRight className={`w-4 h-4 transition-transform ${showOthers ? 'rotate-90' : ''}`} aria-hidden />
              Outras versões encontradas ({others.length})
            </button>
            {showOthers && (
              <>
                <p className="text-xs text-muted-foreground">
                  Vêm de issues vinculadas, de outra rotina ou só da descrição. Confira a origem antes de escolher.
                </p>
                <MentionGroups {...list} mentions={others} />
              </>
            )}
          </div>
        )}
      </div>

      {mentions.length > 0 && (
        <p className="text-xs text-muted-foreground pt-3">
          {branched
            ? 'Mostra, por rotina, a última build de cada branch citada na issue e nas subtarefas.'
            : 'Mostra, por rotina, a última build de cada ciclo (primeiro número da versão) citado na issue e nas subtarefas.'}
        </p>
      )}
    </div>
  );
};
