import React from 'react';
import { GitBranch, History } from 'lucide-react';
import { changesLabel, resumeRepos } from './startEmptyUtils';
import { START_CARD, START_ROW } from './startCardStyles';
import { StartCardHeader } from './StartCardHeader';
import type { StartScreenData } from './useStartScreenData';

/** Sem Jira: onde a pessoa parou, pelos repositórios com alterações ainda sem commit. O clique abre o Git. */
export const StartRetomarCard: React.FC<{ data: StartScreenData; onOpenTab: (tab: string) => void; className?: string }> = ({
  data,
  onOpenTab,
  className = ''
}) => {
  const repos = resumeRepos(data.projects, data.repoCounts, 5);
  return (
    <article aria-label="Retomar" className={`${START_CARD} ${className}`}>
      <StartCardHeader icon={History} title="Retomar" />
      {repos.length > 0 ? (
        <>
          <ul className="m-0 p-0 list-none flex flex-col gap-1.5 min-w-0 [@media(max-height:1000px)]:[&>li:nth-child(n+5)]:hidden [@media(max-height:900px)]:[&>li:nth-child(n+4)]:hidden [@media(max-height:760px)]:[&>li:nth-child(n+3)]:hidden">
            {repos.map((repo) => (
              <li key={repo.path}>
                <button
                  type="button"
                  onClick={() => onOpenTab('git')}
                  title={`${repo.name}: ${changesLabel(repo.changes)} sem commit na branch ${repo.branch}`}
                  className={`${START_ROW} w-full text-left cursor-pointer`}
                >
                  <GitBranch className="w-3.5 h-3.5 shrink-0 text-muted-foreground" aria-hidden="true" />
                  <span className="text-xs font-bold truncate">{repo.name}</span>
                  <span className="flex-1 min-w-0 truncate font-mono text-2xs text-muted-foreground">{repo.branch}</span>
                  <span className="shrink-0 px-2 py-0.5 rounded-full bg-warning/15 text-warning text-[10px] font-bold leading-none">
                    {changesLabel(repo.changes)}
                  </span>
                </button>
              </li>
            ))}
          </ul>
          <p className="m-0 mt-auto text-xs leading-relaxed text-muted-foreground [@media(max-height:800px)]:hidden">
            Repositórios com alterações ainda sem commit. O clique abre o Git.
          </p>
        </>
      ) : (
        <p className="m-0 text-xs leading-relaxed text-muted-foreground">
          {data.projects === null ? 'Procurando repositórios...' : 'Nada pela metade: nenhum repositório com alterações sem commit.'}
        </p>
      )}
    </article>
  );
};
