// O que cada módulo faz, em poucas palavras, e o seu ícone: usado pela colmeia e pela lista de atalhos da tela de início.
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
  Layers,
  LayoutGrid,
  Monitor,
  ScrollText,
  Terminal,
  Workflow,
  type LucideIcon
} from 'lucide-react';
import type { StartShortcut } from './startHomeUtils';

const SHORTCUT_META: Readonly<Record<string, { icon: LucideIcon; hint: string }>> = {
  env: { icon: Terminal, hint: 'Serviços, IDE e Karaf' },
  database: { icon: Database, hint: 'Consultas, tabelas e backups' },
  deploy: { icon: Layers, hint: 'Build Maven e bundles' },
  git: { icon: GitBranch, hint: 'Branches, commits e PRs' },
  karaf: { icon: Box, hint: 'Bundles, features e memória' },
  routines: { icon: LayoutGrid, hint: 'Abrir e atualizar' },
  quality: { icon: ClipboardCheck, hint: 'Matriz de homologação' },
  'http-client': { icon: Globe, hint: 'Testar as APIs REST' },
  docs: { icon: FileText, hint: 'Buscar na documentação' },
  containers: { icon: Boxes, hint: 'Docker e ambientes' },
  apm: { icon: Activity, hint: 'Traces e tempos de resposta' },
  'integration-trace': { icon: Workflow, hint: 'Integração ponta a ponta' },
  'terminal-servers': { icon: Monitor, hint: 'Terminal Server em um clique' },
  logs: { icon: ScrollText, hint: 'Logs ao vivo' }
};

export const shortcutIcon = (tab: string): LucideIcon => SHORTCUT_META[tab]?.icon ?? ArrowRight;

/** Linha embaixo do nome: quanto foi usado na semana ou, numa sugestão, para que serve. */
export const shortcutDetail = (item: StartShortcut): string => {
  if (item.runs > 0) return `${item.runs} ${item.runs === 1 ? 'uso' : 'usos'} na semana`;
  return SHORTCUT_META[item.tab]?.hint ?? '';
};
