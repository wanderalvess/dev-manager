import { TourStep } from '../tourSteps';

export const DATABASE_TOUR_STORAGE_KEY = 'devManager:tour:database';

export const DATABASE_TOUR_STEPS: TourStep[] = [
  {
    target: 'connections-sidebar',
    title: 'Suas Conexões',
    desc: 'Aqui ficam suas conexões salvas com bancos Oracle, MySQL e Postgres; clique em uma para ativá-la.'
  },
  {
    target: 'new-connection-button',
    title: 'Criar Nova Conexão',
    desc: 'Clique aqui para cadastrar uma nova conexão de banco de dados, informando host, porta e credenciais.'
  },
  {
    target: 'table-explorer',
    title: 'Explorador de Tabelas',
    desc: 'As tabelas do banco ativo aparecem sozinhas. Clique em uma para ver os dados; com o botão direito (ou ⋯) você insere registro, importa CSV ou Excel, gera INSERT/UPDATE, copia o DDL, compara a tabela com outra base ou filial e vê quais procedures e triggers a citam. A lupa busca no código do banco. A estrela fixa a tabela no topo.'
  },
  {
    target: 'sql-editor',
    title: 'Editor de Comandos SQL',
    desc: 'Digite ou cole aqui qualquer comando SQL para executar diretamente no banco conectado.'
  },
  {
    target: 'execute-sql-button',
    title: 'Executar Consulta',
    desc: 'Executa o comando SQL do editor no banco ativo (atalho Ctrl+Enter).'
  },
  {
    target: 'results-panel',
    title: 'Painel de Resultados',
    desc: 'Mostra os dados retornados pela consulta, com filtros, ordenação e exportação. Ao abrir uma tabela pela barra lateral, a grade fica editável: insira, edite, duplique ou exclua linhas sem escrever SQL. A seta em colunas como CODCLI abre o registro ligado. Se o comando falhar, o erro vem com botão de copiar e com Como resolver. Se ele não voltar, a aba Travas mostra quem está segurando a tabela.'
  },
  {
    target: 'backup-button',
    title: 'Backup e Agendamento',
    desc: 'Abre a tela Backups de Banco (já na conexão ativa), para rodar backups manuais, agendar execuções automáticas e restaurar arquivos.'
  }
];
