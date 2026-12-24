import React from 'react';
import { Link, Search } from 'lucide-react';
import type { GitTaskItem } from '../../../../../shared/types';
import { describeTaskSearch, type GitTaskSearchOutcome } from '../../../utils/gitTaskSearchView';
import type { SettingsTab } from '../../settings/settingsSections';

interface GitTaskImportSectionProps {
  rawInput: string;
  isLoadingTasks: boolean;
  tasks: GitTaskItem[];
  selectedTaskId: string | undefined;
  onRawInputChange: (value: string) => void;
  onSearch: () => void;
  onSelectTask: (task: GitTaskItem) => void;
  search: GitTaskSearchOutcome | null;
  /** O repositório é do Azure DevOps: a busca também passa por lá. */
  azureRepo: boolean;
  onNavigateToSettings?: (tab: SettingsTab) => void;
}

/** Importa código/título de uma URL ou identificador e lista tarefas encontradas na busca. */
export const GitTaskImportSection: React.FC<GitTaskImportSectionProps> = ({
  rawInput,
  isLoadingTasks,
  tasks,
  selectedTaskId,
  onRawInputChange,
  onSearch,
  onSelectTask,
  search,
  azureRepo,
  onNavigateToSettings
}) => (
  <div className="p-3 bg-muted/20 border border-border/60 rounded-lg space-y-2">
    <label htmlFor="git-task-import" className="text-xs font-semibold text-foreground flex items-center gap-1.5">
      <Link className="w-3.5 h-3.5 text-primary" />
      Endereço, código ou título da tarefa
    </label>
    <div className="flex gap-2">
      <input
        id="git-task-import"
        type="text"
        value={rawInput}
        onChange={(e) => onRawInputChange(e.target.value)}
        placeholder="URL do Azure/Jira ou 'SRE-1234 Ajustes no faturamento'"
        className="flex-1 bg-background border border-input rounded-[10px] px-2.5 py-2.5 text-sm text-foreground font-mono focus:outline-hidden placeholder:text-muted-foreground/50"
      />
      <button
        type="button"
        onClick={onSearch}
        disabled={isLoadingTasks}
        className="px-3 py-1.5 bg-card hover:bg-muted border border-border text-foreground rounded-md text-xs font-medium flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50 shrink-0"
        title="Buscar tarefas vinculadas no Jira / Azure DevOps"
      >
        <Search className={`w-3.5 h-3.5 ${isLoadingTasks ? 'animate-spin' : ''}`} />
        <span>{isLoadingTasks ? 'Buscando...' : 'Buscar'}</span>
      </button>
    </div>
    {describeTaskSearch(search, tasks.length, azureRepo).map((notice) => (
      <p
        key={notice.text}
        role={notice.failed ? 'alert' : 'status'}
        className={`text-xs leading-normal break-words ${notice.failed ? 'text-danger' : 'text-muted-foreground'}`}
      >
        {notice.text}
        {notice.settingsTab && onNavigateToSettings && (
          <button type="button" onClick={() => onNavigateToSettings(notice.settingsTab!)} className="ml-1.5 text-foreground underline cursor-pointer">
            Abrir as Configurações
          </button>
        )}
      </p>
    ))}

    {/* Lista de tarefas retornadas da busca, se houver */}
    {tasks.length > 0 && (
      <div className="mt-2 pt-2 border-t border-border/50 space-y-1">
        <span className="text-xs font-semibold text-muted-foreground block">
          Tarefas encontradas ({tasks.length}):
        </span>
        <div className="max-h-36 overflow-y-auto space-y-1 pr-1">
          {tasks.map((task) => (
            <button
              key={task.id}
              type="button"
              onClick={() => onSelectTask(task)}
              className={`w-full text-left p-1.5 px-2 rounded-md text-xs flex items-center justify-between gap-2 transition-colors border cursor-pointer ${
                selectedTaskId === task.id
                  ? 'bg-muted border-border text-foreground font-semibold'
                  : 'bg-card border-border/50 hover:bg-muted/60 text-muted-foreground hover:text-foreground'
              }`}
            >
              <div className="flex items-center gap-2 truncate">
                <span className="px-1.5 py-0.2 rounded text-2xs font-mono font-bold bg-muted border border-border shrink-0">
                  {task.id}
                </span>
                <span className="truncate">{task.title}</span>
              </div>
              {task.type && (
                <span className="text-2xs text-muted-foreground font-mono shrink-0">{task.type}</span>
              )}
            </button>
          ))}
        </div>
      </div>
    )}
  </div>
);
