export interface TourStep {
  /** data-tour do elemento alvo, ou null para passo de boas-vindas sem spotlight */
  target: string | null;
  title: string;
  desc: string;
}

export const TOUR_STORAGE_KEY = 'devManager:onboardingTourV2';

export const TOUR_STEPS: TourStep[] = [
  {
    target: null,
    title: 'Onde fica cada coisa',
    desc: 'Um passeio de menos de 1 minuto pelo menu lateral e pelo cabeçalho: os grupos de páginas (clique num deles para abrir), a busca e os atalhos que você vai usar todo dia.'
  },
  {
    target: 'nav-infra',
    title: 'Infraestrutura & Ambiente',
    desc: 'O que fica rodando: serviços do ambiente, containers, WinThor e WSL, catálogo de rotinas e Karaf.'
  },
  {
    target: 'nav-obs',
    title: 'Observabilidade & Diagnóstico',
    desc: 'Logs em tempo real, APM e traces, e o rastreio da integração de ponta a ponta.'
  },
  {
    target: 'nav-data',
    title: 'Banco de Dados & Backups',
    desc: 'SQL runner de Oracle, MySQL e Postgres, e os backups com agendamento e webhooks.'
  },
  {
    target: 'nav-dev',
    title: 'Desenvolvimento & Entrega',
    desc: 'O caminho do código: task e PR no Git & Azure DevOps, build e deploy nas esteiras, API Studio e documentação semântica (RAG).'
  },
  {
    target: 'nav-qa',
    title: 'Qualidade & Homologação',
    desc: 'Homologação, Validador Regressivo, Test Runners e TAUT (Cypress).'
  },
  {
    target: 'nav-integrations',
    title: 'Integrações',
    desc: 'MCP, provedores de LLM, Azure DevOps, Jira, Confluence e mais, com o estado de cada uma e um atalho para configurá-la.'
  },
  {
    target: 'search',
    title: 'Busca Rápida',
    desc: 'Ctrl+K encontra páginas, rotinas, repositórios e ações sem tirar a mão do teclado.'
  },
  {
    target: 'status',
    title: 'Diagnósticos & Rede',
    desc: 'IP local, IP do WSL e uso de CPU/RAM da máquina, sempre à vista.'
  },
  {
    target: 'help',
    title: 'Central de Ajuda',
    desc: 'Tutoriais de cada módulo, FAQ, atalhos de teclado — e o botão para refazer este tour.'
  },
  {
    target: 'settings',
    title: 'Configurações',
    desc: 'Caminhos, portas, conexões e integrações. Em Módulos você liga ou desliga as páginas do menu lateral.'
  },
  {
    target: 'refresh',
    title: 'Atualizar Tudo',
    desc: 'Recarrega os dados da tela aberta, o status dos serviços e os repositórios Git. Em Documentação, procura arquivos novos nas pastas.'
  }
];
