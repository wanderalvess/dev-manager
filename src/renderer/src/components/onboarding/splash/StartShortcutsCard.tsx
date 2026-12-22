import React from 'react';
import {
  Activity,
  ArrowRight,
  Box,
  Boxes,
  ClipboardCheck,
  Database,
  FileText,
  GitBranch,
  Globe,
  History,
  LayoutGrid,
  Layers,
  Monitor,
  ScrollText,
  Sparkles,
  Terminal,
  Workflow,
  type LucideIcon
} from 'lucide-react';
import type { StartScreenData } from './useStartScreenData';
import { weekShortcuts } from './startHomeUtils';
import { changesLabel, resumeRepos } from './startEmptyUtils';
import { START_CARD, START_ROW } from './startCardStyles';
import { StartCardHeader } from './StartCardHeader';

// O que cada módulo faz, em poucas palavras: o atalho diz para onde leva e por quê
const SHORTCUT_META: Readonly<Record<string, { icon: LucideIcon; hint: string }>> = {
  env: { icon: Terminal, hint: 'Subir serviços, IDE e Karaf' },
  database: { icon: Database, hint: 'Consultas, tabelas e backups' },
  deploy: { icon: Layers, hint: 'Build Maven e bundles no Karaf' },
  git: { icon: GitBranch, hint: 'Branches, commits e pull requests' },
  karaf: { icon: Box, hint: 'Bundles, features e memória' },
  routines: { icon: LayoutGrid, hint: 'Abrir e atualizar rotinas' },
  quality: { icon: ClipboardCheck, hint: 'Matriz de homologação' },
  'http-client': { icon: Globe, hint: 'Testar as APIs REST' },
  docs: { icon: FileText, hint: 'Buscar na documentação' },
  containers: { icon: Boxes, hint: 'Docker e ambientes' },
  apm: { icon: Activity, hint: 'Traces e tempos de resposta' },
  'integration-trace': { icon: Workflow, hint: 'Seguir uma integração ponta a ponta' },
  'terminal-servers': { icon: Monitor, hint: 'Abrir um Terminal Server com um clique' },
  logs: { icon: ScrollText, hint: 'Logs ao vivo' }
};

/**
 * Sem Jira: onde a pessoa parou (repositórios com alterações não commitadas) e os módulos mais usados na semana, cada um
 * entrando no Hub direto na sua aba. Sem uso contado ainda, os atalhos sugerem o básico do dia a dia.
 */
export const StartShortcutsCard: React.FC<{ data: StartScreenData; onOpenTab: (tab: string) => void; className?: string }> = ({
  data,
  onOpenTab,
  className = ''
}) => {
  const { items, suggested } = weekShortcuts(data.week?.summary ?? null, data.disabledModules, 4, data.userRole);
  const repos = data.disabledModules.includes('git') ? [] : resumeRepos(data.projects, data.repoCounts);
  return (
    <article aria-label="Retomar e atalhos" className={`${START_CARD} ${className}`}>
      {repos.length > 0 && (
        <>
          <StartCardHeader icon={History} title="Retomar" />
          <ul className="m-0 p-0 list-none flex flex-col gap-1 min-w-0 [@media(max-height:900px)]:[&>li:nth-child(n+3)]:hidden">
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
                  <span className="shrink-0 px-1.5 py-0.5 rounded-full bg-warning/15 text-warning text-[10px] font-bold leading-none">
                    {changesLabel(repo.changes)}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </>
      )}
      <StartCardHeader icon={Sparkles} title={suggested ? 'Começar por' : 'Mais usados na semana'} />
      <ul className="m-0 p-0 list-none grid grid-cols-1 sm:grid-cols-2 gap-2 content-start">
        {items.map((item) => {
          const meta = SHORTCUT_META[item.tab];
          const Icon = meta?.icon ?? ArrowRight;
          return (
            <li key={item.tab}>
              <button
                type="button"
                onClick={() => onOpenTab(item.tab)}
                className="group w-full min-h-14 [@media(max-height:800px)]:min-h-12 px-3 py-2 [@media(max-height:800px)]:py-1 rounded-xl border border-border/60 bg-muted/50 flex items-center gap-3 text-left cursor-pointer transition-colors hover:border-primary hover:bg-primary/5"
              >
                <span className="w-8 h-8 shrink-0 rounded-lg bg-primary/10 text-primary flex items-center justify-center">
                  <Icon className="w-4 h-4" aria-hidden="true" />
                </span>
                <span className="flex-1 min-w-0">
                  <span className="block font-bold text-xs sm:text-sm truncate">{item.label}</span>
                  <span className="block text-2xs text-muted-foreground truncate">
                    {item.runs > 0 ? `${item.runs} ${item.runs === 1 ? 'uso' : 'usos'} na semana` : meta?.hint}
                  </span>
                </span>
                <ArrowRight className="w-3.5 h-3.5 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5 group-hover:text-primary" />
              </button>
            </li>
          );
        })}
      </ul>
    </article>
  );
};
