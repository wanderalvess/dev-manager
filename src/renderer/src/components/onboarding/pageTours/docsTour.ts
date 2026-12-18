import { TourStep } from '../tourSteps';

export const DOCS_TOUR_STORAGE_KEY = 'devManager:tour:docs';

export const DOCS_TOUR_STEPS: TourStep[] = [
  {
    target: 'docs-mode-switch',
    title: 'Sete áreas no menu lateral',
    desc: 'Biblioteca: ver e ler seus documentos. Perguntar: um chat para os seus documentos ou para a base compartilhada (APIs Java + TDN), citando as fontes. Vínculos: qual página do TDN documenta cada código. Cobertura: quanto do código já tem TDN. Gerar do código: usa a documentação do OpenWiki que a esteira gera no repositório ou, sem ela, mapeia um projeto Java, sempre com revisão antes de publicar. Divergências: onde código e TDN discordam. Fontes & índice: pastas, Confluence, Jira, indexação, sincronizações e a IA ativa.'
  },
  {
    target: 'search-input',
    title: 'Busca Semântica (RAG)',
    desc: 'Digite uma pergunta em linguagem natural para encontrar trechos relevantes na documentação indexada.'
  },
  {
    target: 'source-filter-select',
    title: 'Filtrar por Fonte',
    desc: 'Restringe a busca a uma fonte específica, como uma pasta, projeto Git, Confluence ou Jira.'
  },
  {
    target: 'search-submit-button',
    title: 'Executar a Busca',
    desc: 'Envia sua pergunta e retorna os trechos de documentos mais relevantes encontrados pela IA.'
  },
  {
    target: 'search-results-list',
    title: 'Resultados da Busca',
    desc: 'Lista os trechos encontrados, com opções para ler, abrir no editor ou revelar o arquivo na pasta.'
  },
  {
    target: 'indexed-docs-catalog',
    title: 'Catálogo de Documentos',
    desc: 'Mostra todos os documentos já indexados quando nenhuma busca está ativa, permitindo navegar e filtrar por nome.'
  }
];
