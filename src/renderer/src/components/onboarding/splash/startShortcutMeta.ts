// Colmeia e lista de atalhos da tela de início. Nome e ícone vêm de appPages; aqui fica só a linha curta que
// cabe na peça (a descrição da tela é longa demais para ela).
import { ArrowRight, type LucideIcon } from 'lucide-react';
import { getAppPage } from '../../../utils/appPages';
import type { StartShortcut } from './startHomeUtils';

const SHORT_HINT: Readonly<Record<string, string>> = {
  env: 'Serviços, IDE e Karaf',
  database: 'Consultas e tabelas',
  deploy: 'Build Maven e bundles',
  git: 'Branches, commits e PRs',
  karaf: 'Bundles, features e memória',
  routines: 'Abrir e atualizar',
  quality: 'Matriz de homologação',
  'http-client': 'Testar as APIs REST',
  docs: 'Buscar na documentação',
  containers: 'Docker e ambientes',
  apm: 'Traces e tempos de resposta',
  'integration-trace': 'Integração ponta a ponta',
  'terminal-servers': 'Terminal Server em um clique',
  logs: 'Logs ao vivo'
};

export const shortcutIcon = (tab: string): LucideIcon => getAppPage(tab)?.icon ?? ArrowRight;

/** Linha embaixo do nome: quanto foi usado na semana ou, numa sugestão, para que serve. */
export const shortcutDetail = (item: StartShortcut): string => {
  if (item.runs > 0) return `${item.runs} ${item.runs === 1 ? 'uso' : 'usos'} na semana`;
  return SHORT_HINT[item.tab] ?? '';
};
