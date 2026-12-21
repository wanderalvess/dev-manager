import React from 'react';
import { Loader2, Search, ListTree } from 'lucide-react';
import type { JiraIssueVersionsResult, JiraVersionMention } from '../../../../shared/types';
import { formatAzureBuildDate } from '../../utils/ccwModalUtils';

interface JiraIssueSearchProps {
  issueInput: string;
  onIssueInputChange: (v: string) => void;
  onSearch: () => void;
  result: JiraIssueVersionsResult | null;
  isLoading: boolean;
  /** Escolhe a versão: preenche a rotina (quando a issue cita uma) e a versão para instalar. */
  onPickVersion: (mention: JiraVersionMention) => void;
  selectedVersion: string;
}

const BRANCH_LABEL: Record<NonNullable<JiraVersionMention['branch']>, string> = {
  master: 'Master',
  develop: 'Develop',
  support: 'Suporte',
  release: 'Release'
};

const SOURCE_LABEL: Record<JiraVersionMention['source'], string> = {
  summary: 'título',
  description: 'descrição',
  comment: 'comentário'
};

/** Busca pela issue pai (Jira): lista as subtarefas e as versões citadas, para escolher uma e instalar. */
export const JiraIssueSearch: React.FC<JiraIssueSearchProps> = ({
  issueInput,
  onIssueInputChange,
  onSearch,
  result,
  isLoading,
  onPickVersion,
  selectedVersion
}) => (
  <div className="space-y-2 rounded-xl border border-border p-3">
    <label htmlFor="jira-issue-input" className="text-xs font-bold text-foreground flex items-center gap-1.5">
      <ListTree className="w-4 h-4 text-info" /> Buscar pela issue pai (Jira)
    </label>
    <div className="flex gap-2">
      <input
        id="jira-issue-input"
        type="text"
        placeholder="Ex: WIN-1234 ou o link da issue no Jira"
        value={issueInput}
        onChange={(e) => onIssueInputChange(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter') {
            e.preventDefault();
            onSearch();
          }
        }}
        className="flex-1 bg-card border border-input rounded-[10px] px-3.5 py-2.5 text-sm text-foreground placeholder-muted-foreground focus:outline-hidden focus:ring-2 focus:ring-ring font-mono"
      />
      <button
        type="button"
        onClick={onSearch}
        disabled={isLoading || !issueInput.trim()}
        className="px-3 py-2 bg-card border border-border hover:bg-muted rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
      >
        {isLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Search className="w-4 h-4" />}
        <span>Buscar versões da issue</span>
      </button>
    </div>

    {result && !result.success && <p className="text-2xs text-danger">{result.message || result.error}</p>}

    {result?.success && result.issue && (
      <div className="space-y-2">
        <p className="text-xs text-foreground">
          <span className="font-mono font-bold">{result.issue.key}</span> {result.issue.summary}{' '}
          <span className="text-2xs text-muted-foreground">
            ({result.issue.type} · {result.issue.status}
            {result.related.length > 0 ? ` · ${result.related.length} subtarefa(s)/vinculada(s)` : ''})
          </span>
        </p>
        {result.message && <p className="text-2xs text-muted-foreground">{result.message}</p>}
        {result.versions.length > 0 && (
          <ul className="max-h-48 overflow-y-auto rounded-xl border border-border divide-y divide-border/60">
            {result.versions.map((m) => (
              <li key={`${m.issueKey}|${m.version}|${m.routine ?? ''}`}>
                <button
                  type="button"
                  onClick={() => onPickVersion(m)}
                  className={`w-full px-3 py-2 flex items-center gap-3 text-left text-xs cursor-pointer transition-colors ${
                    m.version === selectedVersion ? 'bg-primary/10' : 'hover:bg-muted/40'
                  }`}
                >
                  {m.branch && <span className="text-2xs font-bold text-info w-14 shrink-0">{BRANCH_LABEL[m.branch]}</span>}
                  <span className="font-mono font-bold text-foreground">{m.version}</span>
                  {m.routine && <span className="text-2xs text-muted-foreground">rotina {m.routine}</span>}
                  <span className="text-2xs text-muted-foreground">{formatAzureBuildDate(m.created)}</span>
                  <span className="text-2xs text-muted-foreground truncate ml-auto">
                    {[m.issueKey, SOURCE_LABEL[m.source], m.author].filter(Boolean).join(' · ')}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    )}
  </div>
);
