import React from 'react';
import { Database } from 'lucide-react';
import { ModuleBullets, ModuleCardShell, ModuleNavButton, type ModuleCardProps } from './ModuleCardShell';

export const DatabaseModuleCard: React.FC<ModuleCardProps> = ({ onNavigate }) => (
  <ModuleCardShell
    icon={<Database className="w-4 h-4" />}
    iconBoxClass="p-2 rounded-xl bg-success/10 text-success"
    title="2. Banco de Dados"
    subtitle="Oracle · PostgreSQL · MySQL · CLI Custom"
    shortcut="Alt+2"
    footer={
      <ModuleNavButton
        onNavigate={onNavigate}
        target="database"
        colorClass="bg-success/10 hover:bg-success/20 text-success"
        label="Abrir Módulo de Banco de Dados"
      />
    }
  >
    <ModuleBullets
      intro="Gerenciador de bancos multi-vendor com suporte a rotinas de exportação e restauração seguras:"
      checkClass="text-success"
    >
      <span><strong>Modo Personalizado Oracle:</strong> Alternância entre <em>expdp padrão</em>, <em>expdp com VERSION=11.2</em> e <em>exp clássico</em> (sem depender de pasta remota).</span>
      <span><strong>Tokens Dinâmicos:</strong> Marcadores automáticos como <code className="font-mono text-primary">{'{filePath}'}</code>, <code className="font-mono text-primary">{'{user}'}</code>, <code className="font-mono text-primary">{'{connectString}'}</code>.</span>
      <span><strong>Tela Backups de Banco:</strong> backup, restauração, agendamento, arquivos, histórico e webhooks ficam na tela própria <em>Backups de Banco</em> (menu Dados); o botão <em>Backup</em> do Studio abre lá, já na conexão ativa.</span>
      <span><strong>Cron &amp; Retenção:</strong> Backups recorrentes automáticos com expurgo por idade ou limite de arquivos.</span>
      <span><strong>Restore Drill &amp; Webhooks:</strong> Teste de restauração em base temporária e avisos no Discord/Slack.</span>
      <span><strong>Editor SQL para Queries Grandes:</strong> Split redimensionável por arrasto vertical, modo Maximizar (tela cheia para foco total em queries grandes), gutter com números de linha sincronizado, quebra automática (Word Wrap), zoom da fonte (A-/A+) e botão para Formatar SQL automaticamente.</span>
      <span><strong>Parâmetros e Variáveis Dinâmicas:</strong> Suporte completo a Bind Variables (<code className="font-mono text-primary">:VAR</code>), variáveis de substituição do WinThor / SQL*Plus (<code className="font-mono text-primary">&amp;VAR</code> e <code className="font-mono text-primary">&amp;&amp;VAR</code>), scripts (<code className="font-mono text-primary">@VAR</code>) e templates (<code className="font-mono text-primary">{'{VAR}'}</code>), com histórico no cache, suporte a listas <code className="font-mono text-primary">IN (...)</code>, adição manual e substituição inline no editor.</span>
      <span><strong>Statement Tracer &amp; Parâmetros (Binds):</strong> Rastreamento de queries Oracle (<code className="font-mono text-primary">v$session</code>/<code className="font-mono text-primary">v$sql</code>) com captura de valores de binds (<code className="font-mono text-primary">v$sql_bind_capture</code>), dispensando <code className="font-mono text-primary">log:set trace root</code> no Karaf e gerando SQL executável interpolado em 1 clique. A aba <em>Por rotina</em> agrupa o que foi capturado pelo módulo que executou (ex.: rotina <code className="font-mono text-primary">2075</code>), destacando as consultas mais lentas (tempo médio por execução) e as repetidas (possível N+1 ou SQL montado com valores no texto).</span>
      <span><strong>Tabelas à mão:</strong> a lista carrega sozinha ao escolher a conexão; um clique mostra os dados. O botão direito (ou <em>⋯</em>) insere registro, conta linhas, gera SELECT/INSERT/UPDATE/DELETE e copia nome, colunas ou DDL.</span>
      <span><strong>Importar CSV ou Excel:</strong> no botão direito da tabela. O Hub liga as colunas pelo nome, confere todas as linhas antes e grava tudo ou nada. A linha que o banco recusar aparece com o número dela no arquivo.</span>
      <span><strong>De um registro para outro:</strong> passe o mouse numa célula como <code className="font-mono text-primary">CODCLI</code> e clique na seta para abrir aquele cliente em outra aba. O botão direito também lista as tabelas que usam o valor. Funciona mesmo quando o banco não declara a chave estrangeira.</span>
      <span><strong>Comparar bases ou filiais:</strong> no botão direito da tabela (ou de uma linha da grade), <em>Comparar com outra base ou filial</em> mostra o que é diferente, o que falta em cada lado e gera o SQL que iguala o destino. A comparação só lê os bancos.</span>
      <span><strong>Código do banco:</strong> a lupa ao lado de recarregar, na lateral, procura um texto em procedures, packages, triggers e views. No botão direito, <em>Onde aparece no código</em> já procura o nome da tabela. A aba <em>Objetos inválidos</em> mostra por que cada um não compila e recompila os marcados (Oracle).</span>
      <span><strong>Travas:</strong> a aba ao lado do Statement Tracer mostra qual sessão está segurando a tabela, quem espera por ela e o SQL de cada uma. Funciona com o comando do editor preso (Oracle e PostgreSQL).</span>
      <span><strong>Favoritas e recentes:</strong> a estrela fixa a tabela no topo da lateral, e as últimas consultadas ficam logo abaixo, por conexão.</span>
      <span><strong>Inserir, editar e duplicar por formulário:</strong> colunas obrigatórias primeiro, tipo e comentário de cada uma, busca de valores nas chaves estrangeiras e o comando à vista antes de gravar.</span>
      <span><strong>Erro com Como resolver:</strong> botões para copiar o erro (com ou sem o SQL), explicação em português, a tabela pai que falta cadastrar e o SQL para conferir.</span>
      <span><strong>Grade de dados editável:</strong> num SELECT * simples, a grade de resultados vira uma planilha: botão <em>Nova linha</em>, duplo-clique numa célula para editar e botão direito para excluir, duplicar ou copiar a linha como INSERT/UPDATE.</span>
      <span><strong>Integração com tnsnames.ora:</strong> Configure o caminho do arquivo de rede Oracle nas Configurações para buscar conexões TNS e preencher automaticamente os parâmetros no modal de Nova Conexão do DB Studio com 1 clique (Host, Porta, Service Name ou SID).</span>
    </ModuleBullets>
  </ModuleCardShell>
);
