import { TourStep } from '../tourSteps';

export const ROUTINES_TOUR_STORAGE_KEY = 'devManager:tour:routines';

export const ROUTINES_TOUR_STEPS: TourStep[] = [
  {
    target: 'catalogo-rotinas',
    title: 'Catálogo de Rotinas',
    desc: 'As rotinas da sua pasta, os objetos de banco e os serviços do WTA ficam nesta tela.'
  },
  {
    target: 'areas-rotinas',
    title: 'Três áreas',
    desc: 'Rotinas grava na pasta, Objetos de banco (814) grava no banco do WTA e Serviços (801) grava no Karaf.'
  },
  {
    target: 'busca-rotina',
    title: 'Busca Rápida',
    desc: 'Digite parte do número ou nome para filtrar as rotinas instantaneamente.'
  },
  {
    target: 'filtro-modulo',
    title: 'Filtrar por Módulo',
    desc: 'Restrinja a lista às rotinas de um módulo específico do sistema.'
  },
  {
    target: 'atualizar-catalogo',
    title: 'Reler pasta',
    desc: 'Lê a pasta de novo para achar rotinas adicionadas por fora do Hub.'
  },
  {
    target: 'rotinas-favoritas',
    title: 'Lista de rotinas',
    desc: 'As favoritas ficam no topo. Clique numa rotina para atualizar ou voltar a versão no detalhe ao lado.'
  },
  {
    target: 'favoritar-rotina',
    title: 'Marcar como Favorita',
    desc: 'Clique na estrela de qualquer rotina para fixá-la no topo.'
  },
  {
    target: 'executar-rotina',
    title: 'Abrir rotina',
    desc: 'Abre a rotina com um clique. Com o WinThor Start ativado, ela abre por ele, que só precisa do WTA respondendo.'
  }
];
