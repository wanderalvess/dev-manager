import type React from 'react';
import { isModuleEnabled } from '../../../shared/appModules';
import { requestSupportModal } from '../components/support/supportBus';
import {
  Monitor,
  Grid,
  GitPullRequest,
  Terminal,
  Layers,
  Cpu,
  Network,
  HardDriveDownload,
  Settings,
  HelpCircle,
  MessageSquareText,
  RefreshCw,
  Box,
  ScrollText,
  Database,
  FlaskConical,
  FileSearch,
  Activity,
  CheckCheck,
  PlayCircle,
  Zap,
  Camera,
  Workflow,
  ListChecks,
  FileBarChart,
  Globe,
  Plug,
  Route
} from 'lucide-react';

export interface QuickLauncherItem {
  id: string;
  category: 'action' | 'routine' | 'repo';
  title: string;
  subtitle?: string;
  badge?: string;
  icon: React.ElementType;
  onSelect: () => void;
  isFavorite?: boolean;
  /** Score de relevância fuzzy (maior = melhor). Ausente/0 quando a busca está vazia. */
  score?: number;
  /** Índices do título que casaram com a busca, para highlight. */
  titleMatchIndices?: number[];
}

export interface QuickLauncherActionHandlers {
  onNavigate: (tab: string) => void;
  onRefreshAll: () => void;
  onClose: () => void;
  /** Páginas desligadas em Configurações → Módulos não aparecem na busca. */
  disabledModules?: readonly string[];
}

interface NavigationActionSpec {
  id: string;
  tab: string;
  title: string;
  subtitle: string;
  /** Deve bater com App.tsx, Header e a tabela de atalhos da Ajuda. */
  badge?: string;
  icon: React.ElementType;
}

const NAVIGATION_ACTIONS: NavigationActionSpec[] = [
  {
    id: 'act-env',
    tab: 'env',
    title: 'Ambiente Dev',
    subtitle: 'Parar serviços, matar processos e abrir IDE + Servidor Debug',
    badge: 'Alt+1',
    icon: Terminal
  },
  {
    id: 'act-database',
    tab: 'database',
    title: 'Banco de Dados',
    subtitle: 'Conexão e SQL runner Oracle, MySQL e Postgres',
    badge: 'Alt+2',
    icon: Database
  },
  {
    id: 'act-db-backups',
    tab: 'db-backups',
    title: 'Backups de Banco',
    subtitle: 'Backup, restauração, agendamento e histórico dos bancos',
    icon: HardDriveDownload
  },
  {
    id: 'act-containers',
    tab: 'containers',
    title: 'Containers',
    subtitle: 'Gerenciamento de containers (Docker / Podman), métricas e logs',
    badge: 'Alt+3',
    icon: Box
  },
  {
    id: 'act-winthor',
    tab: 'winthor',
    title: 'Ambiente WinThor',
    subtitle: 'Stack WinThor (Oracle XE, WTA, WSH), distros WSL2, snapshots e INFR',
    icon: Network
  },
  {
    id: 'act-terminal-servers',
    tab: 'terminal-servers',
    title: 'Servidores (RDP)',
    subtitle: 'Terminal Server em grupos, com login salvo, abertos com um clique',
    icon: Monitor
  },
  {
    id: 'act-deploy',
    tab: 'deploy',
    title: 'Deploy',
    subtitle: 'Perfis de deploy sequenciais — Karaf, Containers ou comando genérico',
    badge: 'Alt+4',
    icon: Layers
  },
  {
    id: 'act-karaf',
    tab: 'karaf',
    title: 'Karaf & OSGi',
    subtitle: 'Bundles, features, catálogo 801, memória da JVM e diagnósticos',
    icon: Cpu
  },
  {
    id: 'act-git',
    tab: 'git',
    title: 'Git & Azure DevOps Hub',
    subtitle: 'Sincronizar repositórios e gerar Pull Requests',
    badge: 'Alt+5',
    icon: GitPullRequest
  },
  {
    id: 'act-routines',
    tab: 'routines',
    title: 'Catálogo de Rotinas',
    subtitle: 'Rotinas (.EXE e .PC), objetos de banco (814) e serviços (801)',
    badge: 'Alt+6',
    icon: Grid
  },
  {
    id: 'act-docs',
    tab: 'docs',
    title: 'Documentação Semântica',
    subtitle: 'Busca semântica RAG na documentação dos projetos',
    badge: 'Alt+7',
    icon: FileSearch
  },
  {
    id: 'act-logs',
    tab: 'logs',
    title: 'Logs em Tempo Real (Tail -f)',
    subtitle: 'Monitorar em tempo real os arquivos de log configurados',
    badge: 'Alt+8',
    icon: ScrollText
  },
  {
    id: 'act-apm',
    tab: 'apm',
    title: 'APM & Traces (OpenTelemetry)',
    subtitle: 'Métricas, traces distribuídos e observabilidade de APIs',
    badge: 'Alt+0',
    icon: Activity
  },
  {
    id: 'act-integration-trace',
    tab: 'integration-trace',
    title: 'Rastreio de Integração (WinThor, WSH, CH e PDV)',
    subtitle: 'Pré-voo das camadas para testar a integração de ponta a ponta',
    icon: Route
  },
  {
    id: 'act-quality',
    tab: 'quality',
    title: 'Homologação (Matriz & Prontidão)',
    subtitle: 'Matriz de cenários, prontidão da release e relatório de homologação',
    badge: 'Alt+Q',
    icon: CheckCheck
  },
  {
    id: 'act-quality-regression',
    tab: 'quality-regression',
    title: 'Validador Regressivo',
    subtitle: 'Validação de dados Oracle com templates, asserções e payloads de API',
    icon: FlaskConical
  },
  {
    id: 'act-quality-runners',
    tab: 'quality-runners',
    title: 'Test Runners',
    subtitle: 'Suítes automatizadas com sincronização para a Matriz de Homologação',
    icon: PlayCircle
  },
  {
    id: 'act-quality-taut',
    tab: 'quality-taut',
    title: 'TAUT (Cypress)',
    subtitle: 'Automação E2E com Cypress: execução, cobertura e intake via CSV',
    icon: Zap
  },
  {
    id: 'act-quality-testcomplete',
    tab: 'quality-testcomplete',
    title: 'TestComplete',
    subtitle: 'Analisa e compara os logs .mht do TestComplete: o que falhou, por quê e o que mudou',
    icon: FileBarChart
  },
  {
    id: 'act-quality-scenarios',
    tab: 'quality-scenarios',
    title: 'Validação de Cenários',
    subtitle: 'Cenários de comportamento do WinThor em homologação, como o bloqueio de login',
    icon: ListChecks
  },
  {
    id: 'act-issue-run',
    tab: 'issue-run',
    title: 'Testar pela issue',
    subtitle: 'Da issue do Jira ao Zephyr em um fluxo: versão, casos, execução com prints e envio',
    icon: Workflow
  },
  {
    id: 'act-evidence',
    tab: 'evidence',
    title: 'Evidências',
    subtitle: 'Grave tela, prints e passos de teste ou desenvolvimento em relatório HTML/PDF',
    icon: Camera
  },
  {
    id: 'act-http-client',
    tab: 'http-client',
    title: 'API Studio (Postman)',
    subtitle: 'Cliente HTTP para envio de requisições, coleções e testes de APIs REST',
    badge: 'Alt+9',
    icon: Globe
  },
  {
    id: 'act-help',
    tab: 'help',
    title: 'Ajuda & Diagnósticos',
    subtitle: 'FAQ, diagnósticos de rede e atalhos de teclado',
    badge: 'Alt+H',
    icon: HelpCircle
  },
  {
    id: 'act-integrations',
    tab: 'integrations',
    title: 'Integrações',
    subtitle: 'MCP, LLM, Azure DevOps, Jira, Confluence, CCW, OpenTelemetry e webhooks',
    icon: Plug
  },
  {
    id: 'act-settings',
    tab: 'settings',
    title: 'Configurações do Sistema',
    subtitle: 'Gerenciar caminhos, portas e serviços monitorados',
    icon: Settings
  }
];

/** Ações globais do sistema: navegação por aba + recarregar status (mantém a ordem original). */
export function buildQuickLauncherActions({
  onNavigate,
  onRefreshAll,
  onClose,
  disabledModules
}: QuickLauncherActionHandlers): QuickLauncherItem[] {
  const visibleActions = NAVIGATION_ACTIONS.filter((spec) => isModuleEnabled(spec.tab, disabledModules));
  const navigation: QuickLauncherItem[] = visibleActions.map((spec) => ({
    id: spec.id,
    category: 'action',
    title: spec.title,
    subtitle: spec.subtitle,
    badge: spec.badge,
    icon: spec.icon,
    onSelect: () => {
      onNavigate(spec.tab);
      onClose();
    }
  }));

  return [
    ...navigation,
    {
      id: 'act-support',
      category: 'action',
      title: 'Suporte e feedback',
      subtitle: 'Abrir chamado: erro, dúvida, sugestão ou feedback',
      icon: MessageSquareText,
      onSelect: () => (onClose(), requestSupportModal())
    },
    {
      id: 'act-refresh',
      category: 'action',
      title: 'Recarregar esta tela',
      subtitle: 'Atualizar os dados da tela aberta, serviços e repositórios',
      icon: RefreshCw,
      onSelect: () => {
        onRefreshAll();
        onClose();
      }
    }
  ];
}
