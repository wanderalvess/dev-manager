import { TourStep } from '../tourSteps';

export const WINTHOR_TOUR_STORAGE_KEY = 'devManager:tour:winthor';

export const WINTHOR_TOUR_STEPS: TourStep[] = [
  {
    target: 'winthor-header',
    title: 'Ambiente WinThor',
    desc: 'Aqui você instala, liga e confere o ambiente WinThor: banco Oracle, WTA e WSH. A lista geral de containers, grupos e o Compose ficam na tela Containers.'
  },
  {
    target: 'winthor-choice',
    title: 'Local, Docker ou os dois',
    desc: 'Escolha o ambiente instalado neste Windows, o de containers ou Ver os dois. Cada cartão mostra o estado e tem o guia. Abaixo, o painel do ambiente diz o próximo passo; o Assistente do ambiente mostra o que falta e Subir WinThor liga tudo na ordem.'
  }
];
