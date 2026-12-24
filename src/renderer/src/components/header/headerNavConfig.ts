import {
  Terminal,
  Box,
  Layers,
  Cpu,
  Network,
  HardDriveDownload,
  ScrollText,
  Activity,
  Database,
  Grid,
  GitPullRequest,
  FileSearch,
  CheckCheck,
  ClipboardCheck,
  PlayCircle,
  Zap,
  Camera,
  Plug,
  ListChecks,
  FlaskConical,
  FileBarChart,
  Globe,
  Route,
  Monitor,
  Workflow,
  LucideIcon
} from 'lucide-react';

export interface NavSubItem {
  id: string;
  /** Nome único da tela: menu, aba, busca, Ajuda e título da página. */
  label: string;
  /** Só quando o nome não cabe na aba. */
  shortLabel?: string;
  icon: LucideIcon;
  /** Uma linha curta, sem repetir o nome. */
  description: string;
  /** Formato "Alt+X"; o atalho de teclado sai daqui (utils/appShellNavigation). */
  shortcut?: string;
  /** Nomes antigos e termos que a pessoa digitaria na busca rápida. */
  keywords: string[];
  /** Destaque do papel escolhido (Dev/QA): só visual, o módulo continua acessível a todos. */
  recommended?: boolean;
}

export interface NavThemeGroup {
  id: string;
  title: string;
  shortTitle: string;
  compactTitle: string;
  icon: LucideIcon;
  items: NavSubItem[];
}

export const NAV_THEME_GROUPS: NavThemeGroup[] = [
  {
    id: 'infra',
    title: 'Infraestrutura & Ambiente',
    shortTitle: 'Infraestrutura',
    compactTitle: 'Infra',
    icon: Terminal,
    items: [
      {
        id: 'env',
        label: 'Ambiente Dev',
        icon: Terminal,
        description: 'Prepara serviços, processos, IDE e portas para programar',
        shortcut: 'Alt+1',
        keywords: ['pipeline', 'preparar debug', 'parar serviços', 'matar processos', 'perfil', 'scanner de portas']
      },
      {
        id: 'containers',
        label: 'Containers',
        icon: Box,
        description: 'Iniciar, parar e ver logs do Docker e do Podman',
        shortcut: 'Alt+3',
        keywords: ['containers docker', 'docker', 'podman', 'compose', 'imagens', 'volumes']
      },
      {
        id: 'winthor',
        label: 'Ambiente WinThor',
        shortLabel: 'WinThor',
        icon: Network,
        description: 'Oracle, WTA e WSH locais, distros WSL e snapshots',
        keywords: ['stack winthor', 'oracle xe', 'wta', 'wsh', 'wsl2', 'infr', 'bootstrap']
      },
      {
        id: 'terminal-servers',
        label: 'Servidores',
        icon: Monitor,
        description: 'Acesso remoto por grupos, com login salvo',
        keywords: ['servidores rdp', 'rdp', 'terminal server', 'área de trabalho remota', 'conexões']
      },
      {
        id: 'routines',
        label: 'Rotinas',
        icon: Grid,
        description: 'Abrir e atualizar executáveis, objetos de banco e serviços',
        shortcut: 'Alt+6',
        keywords: ['catálogo de rotinas', '814', '801', 'ccw', 'exe', 'pc']
      },
      {
        id: 'karaf',
        label: 'Karaf',
        icon: Cpu,
        description: 'Bundles, features, memória e diagnóstico do servidor',
        keywords: ['karaf & osgi', 'osgi', 'bundles', 'features', 'jvm', 'heap']
      }
    ]
  },
  {
    id: 'obs',
    title: 'Observabilidade & Diagnóstico',
    shortTitle: 'Observabilidade',
    compactTitle: 'Obs',
    icon: Activity,
    items: [
      {
        id: 'logs',
        label: 'Logs',
        icon: ScrollText,
        description: 'Arquivos de log ao vivo, com filtro e busca',
        shortcut: 'Alt+8',
        keywords: ['logs em tempo real', 'tail -f', 'erros', 'fontes de log']
      },
      {
        id: 'apm',
        label: 'APM',
        icon: Activity,
        description: 'Tempo de resposta, erros e caminho das requisições',
        shortcut: 'Alt+0',
        keywords: ['apm & traces', 'traces', 'opentelemetry', 'otel', 'signoz', 'métricas', 'latência']
      },
      {
        id: 'integration-trace',
        label: 'Rastreio de Integração',
        shortLabel: 'Rastreio',
        icon: Route,
        description: 'Do WinThor ao PDV: confere as camadas e segue um lote',
        keywords: ['integração ponta a ponta', 'wsh', 'commerce hub', 'pdv', 'lote', 'pré-voo']
      }
    ]
  },
  {
    id: 'data',
    title: 'Banco de Dados & Backups',
    shortTitle: 'Banco de Dados',
    compactTitle: 'Dados',
    icon: Database,
    items: [
      {
        id: 'database',
        label: 'Banco de Dados',
        icon: Database,
        description: 'Consultas e conexões Oracle, Postgres e MySQL',
        shortcut: 'Alt+2',
        keywords: ['db studio', 'sql', 'oracle', 'postgres', 'mysql', 'conexões', 'tabelas']
      },
      {
        id: 'db-backups',
        label: 'Backups',
        icon: HardDriveDownload,
        description: 'Copiar, restaurar e agendar cópias dos bancos',
        keywords: ['backups de banco', 'restauração', 'restore', 'dump', 'data pump', 'agendamento']
      }
    ]
  },
  {
    id: 'dev',
    title: 'Desenvolvimento & Entrega',
    shortTitle: 'Desenvolvimento',
    compactTitle: 'Dev',
    icon: GitPullRequest,
    items: [
      {
        id: 'git',
        label: 'Git',
        icon: GitPullRequest,
        description: 'Repositórios, branches, commits, PRs e tarefas do Azure',
        shortcut: 'Alt+5',
        keywords: ['git & azure devops', 'azure devops', 'pull request', 'branch', 'commit', 'tasks']
      },
      {
        id: 'deploy',
        label: 'Deploy',
        icon: Layers,
        description: 'Compila e publica no Karaf ou no Docker',
        shortcut: 'Alt+4',
        keywords: ['deploy & esteiras', 'esteiras', 'perfis de deploy', 'build', 'maven', 'delphi', 'publicar']
      },
      {
        id: 'http-client',
        label: 'API Studio',
        icon: Globe,
        description: 'Requisições HTTP com coleções, variáveis e testes',
        shortcut: 'Alt+9',
        keywords: ['postman', 'cliente http', 'rest', 'coleções', 'endpoint']
      },
      {
        id: 'docs',
        label: 'Documentação',
        icon: FileSearch,
        description: 'Busca por assunto nos documentos dos projetos',
        shortcut: 'Alt+7',
        keywords: ['documentação semântica', 'docs', 'documentos', 'rag', 'confluence', 'tdn']
      }
    ]
  },
  {
    id: 'qa',
    title: 'Qualidade & Homologação',
    shortTitle: 'Qualidade',
    compactTitle: 'QA',
    icon: CheckCheck,
    items: [
      {
        id: 'issue-run',
        label: 'Testar pela issue',
        icon: Workflow,
        description: 'Da issue do Jira ao Zephyr: casos, execução e envio',
        keywords: ['testar issue', 'jira', 'zephyr', 'execução', 'casos de teste']
      },
      {
        id: 'evidence',
        label: 'Evidências',
        icon: Camera,
        description: 'Grava tela, prints e passos em um relatório',
        keywords: ['prints', 'captura', 'gravar tela', 'vídeo', 'relatório html', 'pdf']
      },
      {
        id: 'qa-jira-zephyr',
        label: 'Jira & Zephyr',
        icon: Plug,
        description: 'Publica casos e ciclos e monta textos de bugs e testes',
        keywords: ['jira/zephyr', 'ciclos', 'casos de teste', 'prompt', 'bug', 'mcp']
      },
      {
        id: 'quality',
        label: 'Homologação',
        icon: ClipboardCheck,
        description: 'Matriz de cenários e prontidão da versão',
        shortcut: 'Alt+Q',
        keywords: ['homologação & prontidão', 'qualidade', 'matriz', 'release', 'prontidão']
      },
      {
        id: 'quality-regression',
        label: 'Validador Regressivo',
        shortLabel: 'Regressivo',
        icon: FlaskConical,
        description: 'Confere dados do Oracle e respostas de API',
        keywords: ['regressão', 'templates sql', 'asserções', 'payloads']
      },
      {
        id: 'quality-scenarios',
        label: 'Cenários',
        icon: ListChecks,
        description: 'Testa comportamentos do WinThor, como o bloqueio de login',
        keywords: ['validação de cenários', 'bloqueio de login', 'comportamento']
      },
      {
        id: 'quality-testcomplete',
        label: 'TestComplete',
        icon: FileBarChart,
        description: 'Compara execuções e mostra o passo a passo das falhas',
        keywords: ['mht', 'logs do testcomplete', 'testes delphi']
      },
      {
        id: 'quality-taut',
        label: 'TAUT',
        icon: Zap,
        description: 'Testes de ponta a ponta com Cypress e sua cobertura',
        keywords: ['taut (cypress)', 'cypress', 'e2e', 'csv', 'intake']
      },
      {
        id: 'quality-runners',
        label: 'Test Runners',
        icon: PlayCircle,
        description: 'Roda suítes automatizadas e envia o resultado à matriz',
        keywords: ['runners', 'suítes', 'testes automatizados', 'junit', 'npm test']
      }
    ]
  }
];
