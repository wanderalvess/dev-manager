import {
  Terminal,
  Cpu,
  Network,
  HardDriveDownload,
  Boxes,
  Database,
  Layers,
  GitPullRequest,
  Grid,
  Globe,
  FileSearch,
  FileText,
  Activity,
  Route,
  Monitor,
  CheckCheck,
  Settings,
  HelpCircle,
  type LucideIcon
} from 'lucide-react';

export interface HelpOverviewModule {
  navTarget: string;
  icon: LucideIcon;
  title: string;
  description: string;
  shortcut?: string;
  // Classes Tailwind completas (literais) para o scanner do Tailwind enxergá-las.
  hoverBorderClass: string;
  iconClass: string;
  titleHoverClass: string;
}

export const HELP_OVERVIEW_MODULES: HelpOverviewModule[] = [
  {
    navTarget: 'env',
    icon: Terminal,
    title: 'Ambiente Dev',
    description: 'Serviços Windows, liberação de portas e servidor OSGi Debug.',
    shortcut: 'Alt+1',
    hoverBorderClass: 'hover:border-primary/50',
    iconClass: 'text-info',
    titleHoverClass: 'group-hover:text-primary'
  },
  {
    navTarget: 'database',
    icon: Database,
    title: 'Banco de Dados',
    description: 'Database Studio SQL para Oracle, PostgreSQL e MySQL.',
    shortcut: 'Alt+2',
    hoverBorderClass: 'hover:border-success/50',
    iconClass: 'text-success',
    titleHoverClass: 'group-hover:text-success'
  },
  {
    navTarget: 'containers',
    icon: Boxes,
    title: 'Containers Docker',
    description: 'Gestão de ciclo de vida de containers, streaming de logs e status.',
    shortcut: 'Alt+3',
    hoverBorderClass: 'hover:border-info/50',
    iconClass: 'text-info',
    titleHoverClass: 'group-hover:text-info'
  },
  {
    navTarget: 'winthor',
    icon: Network,
    title: 'Ambiente WinThor',
    description: 'Banco Oracle, WTA e WSH: instalados no Windows, em containers no Docker ou os dois.',
    hoverBorderClass: 'hover:border-info/50',
    iconClass: 'text-info',
    titleHoverClass: 'group-hover:text-info'
  },
  {
    navTarget: 'deploy',
    icon: Layers,
    title: 'Deploy & Esteiras',
    description: 'Perfis de build e deploy: Karaf, Maven, Docker compose e scripts custom.',
    shortcut: 'Alt+4',
    hoverBorderClass: 'hover:border-warning/50',
    iconClass: 'text-warning',
    titleHoverClass: 'group-hover:text-warning'
  },
  {
    navTarget: 'karaf',
    icon: Cpu,
    title: 'Karaf & OSGi',
    description: 'Bundles, features, catálogo 801, memória da JVM e diagnósticos do servidor.',
    hoverBorderClass: 'hover:border-warning/50',
    iconClass: 'text-warning',
    titleHoverClass: 'group-hover:text-warning'
  },
  {
    navTarget: 'db-backups',
    icon: HardDriveDownload,
    title: 'Backups de Banco',
    description: 'Backup, restauração, agendamento, arquivos, histórico e webhooks.',
    hoverBorderClass: 'hover:border-success/50',
    iconClass: 'text-success',
    titleHoverClass: 'group-hover:text-success'
  },
  {
    navTarget: 'git',
    icon: GitPullRequest,
    title: 'Git & Azure DevOps',
    description: 'Status de branches, diffs, commits e criação ágil de Pull Requests.',
    shortcut: 'Alt+5',
    hoverBorderClass: 'hover:border-info/50',
    iconClass: 'text-info',
    titleHoverClass: 'group-hover:text-info'
  },
  {
    navTarget: 'routines',
    icon: Grid,
    title: 'Catálogo de Rotinas',
    description: 'Rotinas da pasta (CCW, Azure, .bak), objetos de banco (814) e serviços (801).',
    shortcut: 'Alt+6',
    hoverBorderClass: 'hover:border-primary/50',
    iconClass: 'text-primary',
    titleHoverClass: 'group-hover:text-primary'
  },
  {
    navTarget: 'docs',
    icon: FileSearch,
    title: 'Documentação (RAG)',
    description: 'Busca semântica em manuais e contratos de API com IA local.',
    shortcut: 'Alt+7',
    hoverBorderClass: 'hover:border-primary/50',
    iconClass: 'text-primary',
    titleHoverClass: 'group-hover:text-primary'
  },
  {
    navTarget: 'logs',
    icon: FileText,
    title: 'Logs em Tempo Real',
    description: 'Acompanhamento contínuo (tail -f) de logs de aplicações.',
    shortcut: 'Alt+8',
    hoverBorderClass: 'hover:border-info/50',
    iconClass: 'text-info',
    titleHoverClass: 'group-hover:text-info'
  },
  {
    navTarget: 'terminal-servers',
    icon: Monitor,
    title: 'Servidores (RDP)',
    description: 'Terminal Server em grupos, com login salvo, abertos com um clique.',
    hoverBorderClass: 'hover:border-info/50',
    iconClass: 'text-info',
    titleHoverClass: 'group-hover:text-info'
  },
  {
    navTarget: 'apm',
    icon: Activity,
    title: 'APM & Traces',
    description: 'Receptor OpenTelemetry, latências, erros e waterfall de traces.',
    shortcut: 'Alt+0',
    hoverBorderClass: 'hover:border-danger/50',
    iconClass: 'text-danger',
    titleHoverClass: 'group-hover:text-danger'
  },
  {
    navTarget: 'integration-trace',
    icon: Route,
    title: 'Rastreio de Integração',
    description: 'Pré-voo de WinThor, WSH, CH e PDV para testar a integração de ponta a ponta.',
    hoverBorderClass: 'hover:border-primary/50',
    iconClass: 'text-primary',
    titleHoverClass: 'group-hover:text-primary'
  },
  {
    navTarget: 'quality',
    icon: CheckCheck,
    title: 'Qualidade (QA & PO)',
    description: 'Homologação, validador regressivo, test runners, TAUT (Cypress) e validação de cenários em páginas próprias.',
    shortcut: 'Alt+Q',
    hoverBorderClass: 'hover:border-success/50',
    iconClass: 'text-success',
    titleHoverClass: 'group-hover:text-success'
  },
  {
    navTarget: 'settings',
    icon: Settings,
    title: 'Configurações',
    description: 'Pastas do workspace, portas monitoradas, Karaf e IDEs.',
    hoverBorderClass: 'hover:border-primary/50',
    iconClass: 'text-primary',
    titleHoverClass: 'group-hover:text-primary'
  },
  {
    navTarget: 'help',
    icon: HelpCircle,
    title: 'Central de Ajuda',
    description: 'Tutoriais, documentação dos módulos, FAQ e atalhos globais.',
    shortcut: 'Alt+H',
    hoverBorderClass: 'hover:border-primary/50',
    iconClass: 'text-primary',
    titleHoverClass: 'group-hover:text-primary'
  },
  {
    navTarget: 'http-client',
    icon: Globe,
    title: 'API Studio',
    description: 'Cliente HTTP estilo Postman: coleções, variáveis e testes de APIs REST.',
    shortcut: 'Alt+9',
    hoverBorderClass: 'hover:border-primary/50',
    iconClass: 'text-primary',
    titleHoverClass: 'group-hover:text-primary'
  }
];

/** Título e resumo de cada módulo, para o índice de busca da Ajuda. */
export function getModuleSearchSources(): { title: string; description: string }[] {
  return HELP_OVERVIEW_MODULES.map((m) => ({ title: m.title, description: m.description }));
}
