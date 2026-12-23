import { TourStep } from '../tourSteps';

export const KARAF_TOUR_STORAGE_KEY = 'devManager:tour:karaf';

export const KARAF_TOUR_STEPS: TourStep[] = [
  {
    target: 'karaf-tools',
    title: 'Ferramentas do Karaf',
    desc: 'Bundles OSGi, Features e repositórios e Memória da JVM abrem um painel. Serviços (801) leva para a tela Rotinas.'
  },
  {
    target: 'console-dock',
    title: 'Console do Karaf',
    desc: 'O console fica no rodapé de qualquer tela (Ctrl+`). Os diagnósticos desta tela escrevem a saída nele.'
  }
];
