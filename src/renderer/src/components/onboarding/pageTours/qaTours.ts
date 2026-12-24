import { getAppPage } from '../../../utils/appPages';
import { settingsPath } from '../../../utils/settingsPath';
import { TourStep } from '../tourSteps';

// Tours das páginas de QA (issue #15). O primeiro passo aponta o título da página (data-tour="qa-page-title");
// os demais são passos sem destaque, para não depender da estrutura interna de cada painel.

export const QA_REGRESSION_TOUR_STORAGE_KEY = 'devManager:tour:qa-regression';
export const QA_RUNNERS_TOUR_STORAGE_KEY = 'devManager:tour:qa-runners';
export const QA_TAUT_TOUR_STORAGE_KEY = 'devManager:tour:qa-taut';

export const QA_REGRESSION_TOUR_STEPS: TourStep[] = [
  {
    target: 'qa-page-title',
    title: getAppPage('quality-regression').label,
    desc: 'Confere no Oracle se os dados foram gravados como deviam: você executa um template e vê o que foi aprovado e o que foi reprovado.'
  },
  {
    target: null,
    title: 'Templates',
    desc: 'Cada template tem passos, com uma consulta e as verificações dela. Em "Gerenciar templates" você cria, edita, importa e exporta.'
  },
  {
    target: null,
    title: 'Payload e variáveis',
    desc: 'Cole o JSON enviado pela API ou pelo PDV. Ele preenche as variáveis das consultas, como filial e número do cupom.'
  },
  {
    target: null,
    title: 'Evidência',
    desc: 'Depois de executar, copie a tabela para o Jira ou o relatório em Markdown.'
  }
];

export const QA_RUNNERS_TOUR_STEPS: TourStep[] = [
  {
    target: 'qa-page-title',
    title: getAppPage('quality-runners').label,
    desc: 'Roda suítes de teste na sua máquina, como Maven, Playwright, Cypress e Newman, e guarda o histórico.'
  },
  {
    target: null,
    title: 'Criar e executar',
    desc: 'Comece por um modelo rápido, aponte a pasta do projeto e clique em Executar. A saída aparece ao lado.'
  },
  {
    target: null,
    title: `Levar para ${getAppPage('quality').label}`,
    desc: 'Vincule o runner aos cenários no cadastro dele. Depois da execução, "Atualizar a Matriz" leva o resultado.'
  }
];

export const QA_TAUT_TOUR_STEPS: TourStep[] = [
  {
    target: 'qa-page-title',
    title: getAppPage('quality-taut').label,
    desc: 'Roda os testes do projeto Cypress, com filtro por tag ou arquivo, e mostra quais casos do Zephyr já estão automatizados.'
  },
  {
    target: null,
    title: 'Primeiro, o projeto',
    desc: `Informe a pasta em ${settingsPath('quality')}. A linha do topo mostra se ela foi encontrada.`
  },
  {
    target: null,
    title: 'Roteiro a partir do CSV',
    desc: 'Lê um CSV exportado do Zephyr, aponta o que falta e monta o roteiro para automatizar os casos.'
  }
];
