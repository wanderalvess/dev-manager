import React, { useEffect, useState } from 'react';
import { Info, Loader2, RefreshCw } from 'lucide-react';
import type { JiraIssueVersionsResult, JiraVersionMention } from '../../../../../shared/types';
import { formatAzureBuildDate } from '../../../utils/ccwModalUtils';
import {
  availableFilters,
  BRANCH_LABEL,
  filterLabel,
  filterMentions,
  groupByRoutine,
  hasBranches,
  mentionKey,
  SOURCE_LABEL,
  type BranchFilter
} from '../../../utils/issueRunVersion';

interface VersionListProps {
  result: JiraIssueVersionsResult | null;
  mentions: JiraVersionMention[];
  loading: boolean;
  pickedKey: string | null;
  disabled: boolean;
  onPick: (m: JiraVersionMention) => void;
  onReload: () => void;
  /** Abre Configurações › Azure, onde ficam os ciclos de cada branch. */
  onOpenSettings?: () => void;
}

/** Versões citadas na issue (e nas subtarefas/vinculadas), agrupadas por rotina e com filtro por branch. */
export const VersionList: React.FC<VersionListProps> = ({ result, mentions, loading, pickedKey, disabled, onPick, onReload, onOpenSettings }) => {
  const [filter, setFilter] = useState<BranchFilter>('all');
  const filters = availableFilters(mentions);
  const branched = hasBranches(mentions);
  const groups = groupByRoutine(filterMentions(mentions, filter));

  useEffect(() => setFilter('all'), [result]);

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
        {groups.map((group) => (
          <section key={group.routine ?? 'none'} aria-label={group.routine ? `Rotina ${group.routine}` : 'Rotina não citada'}>
            <h3 className="mb-1.5 text-sm font-semibold text-foreground">{group.routine ? `Rotina ${group.routine}` : 'Rotina não citada'}</h3>
            <ul className="space-y-1.5">
              {group.mentions.map((m) => {
                const selected = mentionKey(m) === pickedKey;
                return (
                  <li key={mentionKey(m)}>
                    <button
                      type="button"
                      disabled={disabled}
                      aria-pressed={selected}
                      onClick={() => onPick(m)}
                      className={`w-full px-4 py-2 rounded-xl border flex items-center gap-4 text-left text-sm cursor-pointer transition-colors disabled:cursor-not-allowed disabled:opacity-60 ${
                        selected ? 'bg-primary/10 border-primary' : 'border-input hover:bg-muted/40'
                      }`}
                    >
                      <span className="font-mono font-bold text-foreground min-w-28 shrink-0">{m.version}</span>
                      {branched && (
                        <span className="w-32 shrink-0">
                          {m.branch && (
                            <span className="px-2 py-0.5 rounded-full bg-muted text-xs font-medium text-foreground">{BRANCH_LABEL[m.branch]}</span>
                          )}
                        </span>
                      )}
                      <span className="text-xs text-muted-foreground shrink-0">{formatAzureBuildDate(m.created)}</span>
                      <span className="text-xs text-muted-foreground truncate ml-auto">
                        {[m.issueKey, SOURCE_LABEL[m.source], m.author].filter(Boolean).join(' · ')}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </section>
        ))}
      </div>

      {mentions.length > 0 && (
        <p className="text-xs text-muted-foreground pt-3">
          {branched
            ? 'Mostra, por rotina, a última build de cada branch citada na issue, nas subtarefas e nas vinculadas.'
            : 'Mostra, por rotina, a última build de cada ciclo (primeiro número da versão) citado na issue, nas subtarefas e nas vinculadas.'}
        </p>
      )}
    </div>
  );
};
