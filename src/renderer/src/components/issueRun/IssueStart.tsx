import React, { useState } from 'react';
import { Clock, Loader2, Search, Trash2 } from 'lucide-react';
import type { IssueRunListItem } from '../../../../shared/issueRun';
import { formatUpdatedAt, listItemHint } from '../../utils/issueRunView';
import { LoadState } from '../ui/LoadState';

/** Tela inicial: campo da issue (chave ou link do Jira) e a lista de testes em andamento para retomar. */
export const IssueStart: React.FC<{
  list: IssueRunListItem[] | null;
  listError: string | null;
  onReloadList: () => void;
  busy: boolean;
  onCreate: (issue: string) => void;
  onOpen: (id: string) => void;
  onDelete: (item: IssueRunListItem) => void;
}> = ({ list, listError, onReloadList, busy, onCreate, onOpen, onDelete }) => {
  const [issue, setIssue] = useState('');
  const canSearch = issue.trim().length > 0 && !busy;
  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    if (canSearch) onCreate(issue);
  };

  return (
    <div className="flex-1 min-h-0 overflow-y-auto grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_280px] xl:grid-cols-[minmax(0,1fr)_360px] gap-4 content-start">
      <form onSubmit={submit} className="rounded-2xl border border-border bg-card p-5 self-start">
        <label htmlFor="issue-run-issue" className="block text-xs font-medium text-muted-foreground mb-2">
          Issue (chave ou link do Jira)
        </label>
        <div className="flex gap-3">
          <input
            id="issue-run-issue"
            value={issue}
            onChange={(e) => setIssue(e.target.value)}
            placeholder="WIN-1234"
            autoFocus
            className="flex-1 min-w-0 h-11 px-4 rounded-[10px] border border-border bg-background font-mono text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-primary/40"
          />
          <button
            type="submit"
            disabled={!canSearch}
            className="h-11 px-5 rounded-[10px] bg-primary text-primary-foreground hover:bg-primary/90 text-sm font-medium flex items-center gap-2 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Search className="w-4 h-4" />} Buscar
          </button>
        </div>
        <p className="mt-3 text-xs text-muted-foreground">O Hub lê a issue no Jira e guia o teste: versão, casos do Zephyr, execução e envio.</p>
      </form>

      <section aria-labelledby="issue-run-resume" className="rounded-2xl border border-border bg-card p-5">
        <h2 id="issue-run-resume" className="text-base font-semibold text-foreground mb-3">
          Retomar um teste
        </h2>
        <LoadState
          loading={list === null}
          error={listError}
          errorTitle="Não foi possível ler os testes salvos"
          onRetry={onReloadList}
          isEmpty={!list?.length}
          empty={<p className="text-sm text-muted-foreground">Nenhum teste em andamento.</p>}
        >
          <ul className="flex flex-col gap-2.5">
            {list?.map((item) => (
              <li key={item.id} className="flex items-center gap-3">
                <Clock className="w-4 h-4 shrink-0 text-muted-foreground" aria-hidden />
                <div className="min-w-0 flex-1">
                  <div className="font-mono text-sm font-semibold text-foreground">{item.issueKey}</div>
                  <div className="text-xs text-muted-foreground truncate" title={item.issueSummary}>
                    {listItemHint(item)} · {formatUpdatedAt(item.updatedAt)}
                  </div>
                </div>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => onOpen(item.id)}
                  className="h-9 px-4 rounded-[10px] border border-border bg-card hover:bg-muted text-sm font-medium text-foreground cursor-pointer disabled:opacity-50"
                >
                  Retomar
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => onDelete(item)}
                  aria-label={`Excluir o teste de ${item.issueKey}`}
                  title="Excluir"
                  className="h-9 w-9 rounded-[10px] text-muted-foreground hover:text-danger hover:bg-danger/10 flex items-center justify-center cursor-pointer disabled:opacity-50"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </li>
            ))}
          </ul>
        </LoadState>
      </section>
    </div>
  );
};
