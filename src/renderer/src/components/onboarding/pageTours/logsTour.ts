import { TourStep } from '../tourSteps';

export const LOGS_TOUR_STORAGE_KEY = 'devManager:tour:logs';

export const LOGS_TOUR_STEPS: TourStep[] = [
  {
    target: 'selecionar-fonte-log',
    title: 'Arquivo aberto',
    desc: 'Troque entre os arquivos de log cadastrados. O último aberto volta na próxima vez.'
  },
  {
    target: 'gerenciar-fontes',
    title: 'Gerenciar arquivos',
    desc: 'Cadastre, edite ou remova os arquivos que você acompanha.'
  },
  {
    target: 'status-conexao-live',
    title: 'Situação do arquivo',
    desc: 'Mostra se o log está ao vivo, pausado ou se o arquivo não foi encontrado.'
  },
  {
    target: 'campo-busca-logs',
    title: 'Buscar no log',
    desc: 'Localize uma palavra e ande com Enter e Shift+Enter, ou mude para Filtrar e veja só as linhas encontradas.'
  },
  {
    target: 'filtro-severidade',
    title: 'Nível',
    desc: 'Mostre só as linhas de um nível, como ERROR ou WARN. O número ao lado é a contagem.'
  },
  {
    target: 'console-live-tail',
    title: 'Linhas do log',
    desc: 'As linhas novas aparecem aqui na hora, com cor por nível.'
  },
  {
    target: 'acoes-limpar-exportar',
    title: 'Copiar e baixar',
    desc: 'Copie as linhas exibidas ou baixe em .txt.'
  }
];
