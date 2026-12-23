import React, { useId, useEffect, useState } from 'react';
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
}) => {
  // O detalhe da rotina e a janela podem estar abertos juntos: o id fixo ligaria o rótulo ao campo do outro
  const uid = useId();
  // Filtro por branch: escolher uma já seleciona a última build dela, pronta para baixar
  const [branch, setBranch] = useState<'all' | NonNullable<JiraVersionMention['branch']>>('all');
  const [showOthers, setShowOthers] = useState(false);
  const versions = result?.versions ?? [];
  const others = result?.otherVersions ?? [];
  const branches = (Object.keys(BRANCH_LABEL) as (keyof typeof BRANCH_LABEL)[]).filter((b) => versions.some((v) => v.branch === b));
  const main = branch === 'all' ? versions : versions.filter((v) => v.branch === branch);
  const shown = showOthers ? [...main, ...others] : main;

  useEffect(() => {
    setBranch('all');
    setShowOthers(false);
  }, [result]);

  const chooseBranch = (next: typeof branch) => {
    setBranch(next);
    const first = next === 'all' ? undefined : versions.find((v) => v.branch === next);
    if (first) onPickVersion(first);
  };

  return (
  <div className="space-y-2 rounded-xl border border-border p-3">
    <label htmlFor={`${uid}-jira-issue-input`} className="text-xs font-bold text-foreground flex items-center gap-1.5">
      <ListTree className="w-4 h-4 text-info" /> Buscar pela issue pai (Jira)
    </label>
    <div className="flex gap-2">
      <input
        id={`${uid}-jira-issue-input`}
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
        {branches.length > 1 && (
          <div className="flex flex-wrap gap-1.5" role="group" aria-label="Filtrar versões por branch">
            {(['all', ...branches] as const).map((b) => (
              <button
                key={b}
                type="button"
                onClick={() => chooseBranch(b)}
                className={`px-2.5 py-1 rounded-full text-2xs font-bold border cursor-pointer ${
                  branch === b ? 'bg-primary/10 border-primary text-foreground' : 'border-border text-muted-foreground hover:bg-muted/40'
                }`}
              >
                {b === 'all' ? 'Todas' : `Só ${BRANCH_LABEL[b]}`}
              </button>
            ))}
          </div>
        )}
        {shown.length > 0 && (
          <ul className="max-h-48 overflow-y-auto rounded-xl border border-border divide-y divide-border/60">
            {shown.map((m) => (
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
        {others.length > 0 && (
          <button
            type="button"
            aria-expanded={showOthers}
            title="De issues vinculadas, de outra rotina ou só da descrição"
            onClick={() => setShowOthers((open) => !open)}
            className="text-2xs font-medium text-primary hover:underline cursor-pointer"
          >
            {showOthers ? 'Esconder outras versões encontradas' : `Mostrar outras versões encontradas (${others.length})`}
          </button>
        )}
      </div>
    )}
  </div>
  );
};
