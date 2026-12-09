import { TourStep } from '../tourSteps';

// Tours das páginas de QA (issue #15). O primeiro passo aponta o título da página (data-tour="qa-page-title");
// os demais são passos sem destaque, para não depender da estrutura interna de cada painel.

export const QA_REGRESSION_TOUR_STORAGE_KEY = 'devManager:tour:qa-regression';
export const QA_RUNNERS_TOUR_STORAGE_KEY = 'devManager:tour:qa-runners';
export const QA_TAUT_TOUR_STORAGE_KEY = 'devManager:tour:qa-taut';

export const QA_REGRESSION_TOUR_STEPS: TourStep[] = [
  {
    target: 'qa-page-title',
    title: 'Validador Regressivo',
    desc: 'Valida dados no Oracle depois de uma mudança: você roda um template de asserções e o Hub mostra o que passou e o que divergiu.'
  },
  {
    target: null,
    title: 'Templates e variáveis',
    desc: 'Cada template reúne as consultas e as asserções esperadas. Variáveis deixam o mesmo template valer para outra filial, data ou ambiente.'
  },
  {
    target: null,
    title: 'Payloads de API',
    desc: 'O validador também trabalha com payloads de API, no mesmo roteiro das asserções.'
  },
  {
    target: null,
    title: 'Gerenciar templates',
    desc: 'Use o gerenciador de templates para criar, editar e reaproveitar os roteiros da equipe.'
  }
];

export const QA_RUNNERS_TOUR_STEPS: TourStep[] = [
  {
    target: 'qa-page-title',
    title: 'Test Runners',
    desc: 'Executa suítes automatizadas e mostra o resultado de cada uma sem sair do Hub.'
  },
  {
    target: null,
    title: 'Executar uma suíte',
    desc: 'Escolha a suíte e execute. O resultado aparece na própria tela.'
  },
  {
    target: null,
    title: 'Sincronizar com a Homologação',
    desc: 'O resultado pode ser sincronizado com os cenários da Matriz de Homologação.'
  }
];

export const QA_TAUT_TOUR_STEPS: TourStep[] = [
  {
    target: 'qa-page-title',
    title: 'TAUT (Cypress)',
    desc: 'Automação de testes E2E com Cypress: configure o projeto, execute os testes e acompanhe a cobertura.'
  },
  {
    target: null,
    title: 'Primeiro, o projeto',
    desc: 'Informe o projeto TAUT em Configurações → Qualidade. O painel avisa quando algo estiver faltando.'
  },
  {
    target: null,
    title: 'Intake por CSV',
    desc: 'Importe casos de teste por CSV (intake) para levá-los ao fluxo de automação.'
  }
];
