import { TourStep } from '../tourSteps';

export const DOCS_TOUR_STORAGE_KEY = 'devManager:tour:docs';

export const DOCS_TOUR_STEPS: TourStep[] = [
  {
    target: 'docs-mode-switch',
    title: 'Quatro áreas, uma por tarefa',
    desc: 'Documentos: ler e buscar os seus arquivos. Perguntar: a IA responde com base nos seus documentos ou na base compartilhada do time. Escrever: documentar uma issue ou um código. Código × TDN: o que falta ou está diferente no TDN. Em Configurar ficam as pastas, o Confluence e o Jira.'
  },
  {
    target: 'search-input',
    title: 'Buscar no conteúdo',
    desc: 'Escreva uma palavra ou uma frase. A busca olha dentro dos arquivos, não só no nome.'
  },
  {
    target: 'source-filter-select',
    title: 'Filtrar por Fonte',
    desc: 'Restringe a busca a uma fonte específica, como uma pasta, projeto Git, Confluence ou Jira.'
  },
  {
    target: 'search-submit-button',
    title: 'Buscar ou perguntar',
    desc: 'Buscar mostra os trechos encontrados. Perguntar à IA leva o texto para a área Perguntar, que escreve uma resposta.'
  },
  {
    target: 'search-results-list',
    title: 'Resultados da Busca',
    desc: 'Lista os trechos encontrados, com opções para ler, abrir no editor ou revelar o arquivo na pasta.'
  },
  {
    target: 'indexed-docs-catalog',
    title: 'Lista de documentos',
    desc: 'Clique em Ler para abrir o documento ao lado. À esquerda, escolha a pasta; à direita, filtre pelo nome.'
  }
];
