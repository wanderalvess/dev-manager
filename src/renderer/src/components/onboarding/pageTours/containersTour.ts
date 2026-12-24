import { TourStep } from '../tourSteps';

export const CONTAINERS_TOUR_STORAGE_KEY = 'devManager:tour:containers';

// Passos cujo alvo não está na tela (ex.: métricas só existem na visão de cartões) são pulados pelo tour.
export const CONTAINERS_TOUR_STEPS: TourStep[] = [
  {
    target: 'page-header',
    title: 'Qual Docker você está vendo',
    desc: 'Em Runtime você escolhe o Docker do Windows ou o de uma distro do WSL, e a tela mostra os containers dele. Para criar e atualizar banco, WTA e WSH, use a tela Ambiente WinThor.'
  },
  {
    target: 'compose-panel',
    title: 'Docker Compose',
    desc: 'Escolha um docker-compose.yml para subir, reiniciar, derrubar e ver os logs e o status dos serviços dele.'
  },
  {
    target: 'container-groups',
    title: 'Grupos',
    desc: 'Salve os containers que você usa juntos. Subir grupo liga todos na ordem definida e Parar desliga na ordem inversa.'
  },
  {
    target: 'container-filters',
    title: 'Achar o container certo',
    desc: 'Filtre por texto, estado (inclusive "Com problema"), tipo e ambiente, e escolha a ordem. Atalhos: / vai para a busca e Esc limpa. Os filtros ficam salvos.'
  },
  {
    target: 'container-view',
    title: 'Cartões, tabela e ambientes',
    desc: 'Alterne entre cartões e a tabela compacta (padrão a partir de 8 containers). "Por ambiente" agrupa oracle/wta/wsh-<nome> com botões para subir e parar o ambiente na ordem certa.'
  },
  {
    target: 'container-list',
    title: 'Lista de Containers',
    desc: 'Todos os containers detectados aparecem aqui, com nome, imagem, portas e status atualizados em tempo real. Marque vários para agir em lote.'
  },
  {
    target: 'container-stats',
    title: 'Métricas de Uso',
    desc: 'Enquanto o container está rodando, você vê o consumo de CPU e memória atualizados a cada poucos segundos.'
  },
  {
    target: 'container-actions',
    title: 'Iniciar, Parar e Reiniciar',
    desc: 'Controle o ciclo de vida do container: iniciar quando parado, ou parar/reiniciar quando em execução.'
  },
  {
    target: 'container-terminal',
    title: 'Terminal externo',
    desc: 'Abre um terminal interativo no Windows Terminal, para programas como vim ou sqlplus interativo. Para comandos rápidos use a aba Console dos logs.'
  },
  {
    target: 'container-logs',
    title: 'Logs e Console',
    desc: 'Abre o log em tela grande: filtro por nível (oculte DEBUG/TRACE), busca, janela de tempo e Live. A aba Console roda comandos e sugestões por tipo de container sem sair do Hub.'
  }
];
