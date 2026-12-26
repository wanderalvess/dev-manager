import React from 'react';
import type { FaqItem } from '../helpData';
import { getDatabaseSshFaq } from './databaseSshFaq';

const CATEGORY = 'Banco de Dados & Backup';

const Code: React.FC<{ children: React.ReactNode }> = ({ children }) => <code className="font-mono text-primary font-semibold">{children}</code>;

export function getDatabaseFaq(onNavigate?: (tab: string) => void): FaqItem[] {
  const openStudio = onNavigate && (
    <button type="button" onClick={() => onNavigate('database')} className="text-2xs font-semibold text-primary hover:underline cursor-pointer">
      Abrir Banco de Dados
    </button>
  );
  return [
    {
      id: 'database-insert-update',
      question: 'Como inserir ou alterar um registro sem escrever o INSERT ou o UPDATE?',
      category: CATEGORY,
      tags: ['insert', 'update', 'inserir', 'editar', 'duplicar', 'registro', 'formulário', 'tabela', 'banco', 'sql', 'chave estrangeira'],
      answer: (
        <div className="space-y-2 text-xs leading-relaxed text-muted-foreground">
          <p>No DB Studio há três caminhos, todos com o comando à vista antes de gravar:</p>
          <ul className="list-disc pl-4 space-y-1.5">
            <li>
              <strong className="text-foreground">Inserir:</strong> clique com o botão direito na tabela (ou no botão <strong className="text-foreground">⋯</strong>) e
              escolha <strong className="text-foreground">Inserir registro</strong>. O formulário abre nas colunas obrigatórias, mostra tipo e comentário de cada uma e, nas
              chaves estrangeiras, o botão <strong className="text-foreground">Buscar</strong> lista os valores que existem na outra tabela.
            </li>
            <li>
              <strong className="text-foreground">Editar ou duplicar:</strong> selecione a linha na grade e use <strong className="text-foreground">Editar linha</strong> ou{' '}
              <strong className="text-foreground">Duplicar</strong>. Duplicar é o mais rápido em tabelas com muitas colunas: troque a chave e grave. Editar pede uma tabela com
              chave primária (no Oracle e no PostgreSQL funciona também sem ela).
            </li>
            <li>
              <strong className="text-foreground">Só o texto do comando:</strong> o mesmo menu gera SELECT, INSERT, UPDATE ou DELETE com as colunas da tabela, e o botão direito
              numa linha copia aquela linha como INSERT ou UPDATE.
            </li>
          </ul>
          <p>
            Para gravar uma expressão do banco em vez de um texto, comece o campo com <Code>=</Code>, por exemplo <Code>=SYSDATE</Code>. Em modo manual, a gravação só vale depois do
            Commit (<Code>F11</Code>).
          </p>
          {openStudio}
        </div>
      )
    },
    {
      id: 'database-grid-selection',
      question: 'Como somar uma coluna ou copiar várias células do resultado?',
      category: CATEGORY,
      tags: ['somar', 'soma', 'média', 'selecionar', 'copiar', 'células', 'coluna', 'excel', 'in', 'data', 'grade', 'banco', 'sql'],
      answer: (
        <div className="space-y-2 text-xs leading-relaxed text-muted-foreground">
          <p>Selecione as células como numa planilha:</p>
          <ul className="list-disc pl-4 space-y-1.5">
            <li>
              <strong className="text-foreground">Várias células:</strong> arraste o mouse, ou clique numa ponta e use <Code>Shift</Code>+clique na outra. <Code>Shift</Code>+setas
              ajusta, <Code>Ctrl+A</Code> pega tudo e <Code>Esc</Code> desfaz.
            </li>
            <li>
              <strong className="text-foreground">Linhas inteiras:</strong> clique ou arraste no número da linha.
            </li>
            <li>
              <strong className="text-foreground">Coluna inteira:</strong> no menu ao lado do nome da coluna, escolha{' '}
              <strong className="text-foreground">Selecionar a coluna para copiar ou somar</strong>.
            </li>
          </ul>
          <p>
            O rodapé mostra soma, média, menor e maior dos números, e copia de quatro jeitos: os valores (<Code>Ctrl+C</Code>), para o Excel com os nomes das colunas, como condição{' '}
            <Code>IN (...)</Code> para usar num WHERE, ou como INSERTs.
          </p>
          <p>
            As datas aparecem em <Code>DD/MM/AAAA</Code>, na hora que está no banco. É esse texto que a busca e os filtros procuram, e é assim que você digita ao editar uma célula.
          </p>
          {openStudio}
        </div>
      )
    },
    {
      id: 'database-diagram',
      question: 'Como ver quais tabelas se ligam a uma tabela?',
      category: CATEGORY,
      tags: ['diagrama', 'der', 'relacionamento', 'ligação', 'chave estrangeira', 'join', 'mermaid', 'tabela', 'banco'],
      answer: (
        <div className="space-y-2 text-xs leading-relaxed text-muted-foreground">
          <p>
            Na lateral, clique com o botão direito na tabela e escolha <strong className="text-foreground">Diagrama das tabelas ligadas</strong>. À direita ficam as tabelas para as quais ela
            aponta; à esquerda, as que apontam para ela.
          </p>
          <ul className="list-disc pl-4 space-y-1.5">
            <li>
              <strong className="text-foreground">Linha tracejada:</strong> o banco não declara a chave, e a ligação foi deduzida pelo nome da coluna. No WinThor quase todas são assim. Confira antes de usar.
            </li>
            <li>
              <strong className="text-foreground">Mais tabelas:</strong> clique numa tabela do desenho e marque as vizinhas na lista ao lado.
            </li>
            <li>
              <strong className="text-foreground">Gerar SELECT com JOIN:</strong> abre no editor a consulta que junta as tabelas do desenho, sem executar.
            </li>
          </ul>
          {openStudio}
        </div>
      )
    },
    {
      id: 'database-script-history',
      question: 'Como ver o resultado de cada comando de um script e reusar o que já executei?',
      category: CATEGORY,
      tags: ['script', 'f5', 'vários comandos', 'histórico', 'erro', 'continuar', 'executar', 'banco', 'sql'],
      answer: (
        <div className="space-y-2 text-xs leading-relaxed text-muted-foreground">
          <p>
            <Code>F5</Code> executa todos os comandos do editor, na ordem. À esquerda do resultado aparece a lista deles, com linhas e tempo. Clique num comando para ver o resultado dele.
          </p>
          <ul className="list-disc pl-4 space-y-1.5">
            <li>
              <strong className="text-foreground">Erro no meio:</strong> o script para nesse comando e mostra o erro. O que rodou antes não é desfeito, a não ser que a transação esteja em{' '}
              <strong className="text-foreground">Manual</strong> e você use Rollback. <strong className="text-foreground">Continuar do comando...</strong> segue a partir do seguinte.
            </li>
            <li>
              <strong className="text-foreground">Variáveis:</strong> cada uma é pedida uma vez e vale para o script inteiro.
            </li>
            <li>
              <strong className="text-foreground">Histórico:</strong> guarda os últimos 300 comandos por dia, com busca e filtro por conexão e por erro. Abrir ou executar de lá usa outra aba quando o
              editor tem texto.
            </li>
          </ul>
          <p>Comandos com senha no texto, como CREATE USER, não ficam no histórico.</p>
          {openStudio}
        </div>
      )
    },
    {
      id: 'database-follow-record',
      question: 'Como abrir o cliente, o produto ou o pedido a partir de uma linha da grade?',
      category: CATEGORY,
      tags: ['chave estrangeira', 'fk', 'relacionamento', 'ligação', 'codcli', 'codprod', 'numped', 'navegar', 'registro', 'favoritas', 'recentes', 'tabela', 'banco'],
      answer: (
        <div className="space-y-2 text-xs leading-relaxed text-muted-foreground">
          <p>
            Passe o mouse na célula e clique na seta, ou use o botão direito e escolha <strong className="text-foreground">Abrir em ...</strong>. O registro abre em outra aba, e a
            linha de onde você saiu continua na tela. Para o caminho contrário, <strong className="text-foreground">Ver tabelas que usam este valor</strong> lista as que têm chave
            estrangeira para ele e as que têm uma coluna de mesmo nome.
          </p>
          <p>
            Quando o banco não declara a chave (no WinThor, <Code>PCPEDC</Code>, <Code>PCPEDI</Code> e <Code>PCMOV</Code> não têm nenhuma), a ligação é deduzida: pelas chaves de outras
            tabelas que usam o mesmo nome de coluna e pela chave primária. Pare o mouse sobre a seta para ver se a ligação é declarada ou deduzida, e confira se é a tabela certa antes de
            usar o resultado para alterar dados. Colunas de nome genérico, como <Code>ID</Code> e <Code>CODIGO</Code>, só ganham a seta quando a chave é declarada.
          </p>
          <p>As chaves são lidas uma vez por conexão, depois da primeira consulta com linhas. Num banco grande isso leva alguns segundos.</p>
          {openStudio}
        </div>
      )
    },
    {
      id: 'database-code',
      question: 'Como descobrir qual procedure, package ou trigger mexe numa tabela? E como recompilar os objetos inválidos?',
      category: CATEGORY,
      tags: ['código', 'procurar', 'buscar', 'procedure', 'package', 'trigger', 'function', 'view', 'user_source', 'inválido', 'invalid', 'recompilar', 'compile', 'ora-04063', 'ora-04068', 'ora-06508', 'banco'],
      answer: (
        <div className="space-y-2 text-xs leading-relaxed text-muted-foreground">
          <p>
            Na lateral, botão direito na tabela e <strong className="text-foreground">Onde aparece no código...</strong>. Para outro texto, use a lupa ao lado de recarregar.
          </p>
          <ul className="list-disc space-y-1 pl-4">
            <li>
              <strong className="text-foreground">Palavra inteira:</strong> marcada, <Code>PCPED</Code> não traz <Code>PCPEDC</Code>.
            </li>
            <li>
              <strong className="text-foreground">O que é lido:</strong> os objetos do usuário da conexão. Código ofuscado não dá para ler, e a tela diz quantos ficaram de fora.
            </li>
            <li>
              <strong className="text-foreground">Objetos inválidos (Oracle):</strong> a outra aba mostra o erro e a linha de cada um. <strong className="text-foreground">Recompilar</strong> não muda o
              código, mas quem estiver usando o objeto pode esperar ou receber erro. Em produção, combine o horário.
            </li>
            <li>
              <strong className="text-foreground">Continuou inválido?</strong> O erro novo aparece na lista. Quase sempre falta uma tabela, uma coluna ou outro objeto que ele usa.
            </li>
          </ul>
        </div>
      )
    },
    {
      id: 'database-import',
      question: 'Como importar um CSV ou uma planilha do Excel para uma tabela?',
      category: CATEGORY,
      tags: ['importar', 'csv', 'excel', 'xlsx', 'planilha', 'carga', 'insert', 'em massa', 'decimal', 'vírgula', 'data', 'acento', 'banco'],
      answer: (
        <div className="space-y-2 text-xs leading-relaxed text-muted-foreground">
          <p>
            Na lateral, clique com o botão direito na tabela e escolha <strong className="text-foreground">Importar CSV ou Excel...</strong>. Nada vai para o banco antes de você confirmar.
          </p>
          <ul className="list-disc space-y-1 pl-4">
            <li>
              <strong className="text-foreground">Ligue as colunas.</strong> O Hub casa pelo nome e pelo comentário da coluna. O que ficar errado se troca na lista.
            </li>
            <li>
              <strong className="text-foreground">Falta uma obrigatória no arquivo?</strong> Informe um valor igual para todas as linhas, como <Code>1</Code> ou <Code>=SYSDATE</Code>.
            </li>
            <li>
              <strong className="text-foreground">Confira.</strong> Texto onde cabe número, data que não existe e texto grande demais aparecem com a linha do arquivo. O botão só libera sem eles.
            </li>
            <li>
              <strong className="text-foreground">Tudo ou nada.</strong> Se o banco recusar alguma linha, a tela mostra quais e nada fica gravado. Corrija o arquivo e escolha de novo.
            </li>
          </ul>
          <p>
            Célula vazia entra como <Code>NULL</Code>. As linhas entram sempre como registros novos: para mudar os que já existem, use <Code>UPDATE</Code>. O limite é de 20 MB ou 50 mil linhas. O <Code>.xls</Code> antigo
            precisa ser salvo como <Code>.xlsx</Code>.
          </p>
        </div>
      )
    },
    {
      id: 'database-locks',
      question: 'Meu UPDATE não volta, ou deu ORA-00054. Como descobrir quem está travando a tabela?',
      category: CATEGORY,
      tags: ['trava', 'travado', 'lock', 'bloqueio', 'sessão', 'kill session', 'ora-00054', 'ora-00060', 'deadlock', 'v$session', 'v$locked_object', 'transação', 'commit', 'banco'],
      answer: (
        <div className="space-y-2 text-xs leading-relaxed text-muted-foreground">
          <p>
            Na área de resultado, abra a aba <strong className="text-foreground">Travas</strong>. Ela lê o banco por outra conexão, então funciona com o comando ainda preso.
          </p>
          <ul className="list-disc space-y-1 pl-4">
            <li>
              <strong className="text-foreground">Quem está travando</strong> vem primeiro, com as sessões que esperam logo abaixo.
            </li>
            <li>
              <strong className="text-foreground">Transações abertas</strong> são as que seguram tabela sem ninguém esperando. É daí que vem o <Code>ORA-00054</Code> de um <Code>TRUNCATE</Code> ou de um <Code>ALTER TABLE</Code>.
            </li>
            <li>
              <strong className="text-foreground">Sessão do próprio Hub:</strong> confirme (F11) ou desfaça (F12) a transação na aba do editor.
            </li>
            <li>
              <strong className="text-foreground">Sessão de outra pessoa:</strong> peça para ela concluir. <strong className="text-foreground">Comando para encerrar</strong> abre o comando no editor, sem executar. Encerrar desfaz
              o que a sessão não confirmou.
            </li>
          </ul>
          <p>O usuário da conexão precisa ler as sessões do banco. Sem essa permissão, a aba mostra o <Code>GRANT</Code> para copiar.</p>
        </div>
      )
    },
    {
      id: 'database-compare',
      question: 'Como descobrir o que é diferente entre duas bases ou entre duas filiais?',
      category: CATEGORY,
      tags: ['comparar', 'comparação', 'diferença', 'parâmetro', 'pcparamfilial', 'filial', 'base', 'cliente', 'homologação', 'igualar', 'copiar parâmetro', 'csv', 'tabela', 'banco'],
      answer: (
        <div className="space-y-2 text-xs leading-relaxed text-muted-foreground">
          <p>
            Na lateral, botão direito na tabela e <strong className="text-foreground">Comparar com outra base ou filial...</strong>. Para um registro só, use a mesma opção no botão
            direito da linha na grade. As duas conexões precisam ser do mesmo tipo de banco.
          </p>
          <ul className="list-disc space-y-1 pl-4">
            <li>
              <strong className="text-foreground">Duas bases:</strong> escolha a conexão de destino e clique em Comparar.
            </li>
            <li>
              <strong className="text-foreground">Duas filiais:</strong> preencha <Code>CODFILIAL</Code> com um valor na origem e outro no destino. O destino pode ser a mesma conexão.
            </li>
            <li>
              <strong className="text-foreground">Tabela sem chave primária:</strong> marque as colunas que identificam cada linha. Se elas se repetirem, a tela avisa e não compara.
            </li>
            <li>
              <strong className="text-foreground">Tabela grande:</strong> o limite é de 50 mil linhas por lado, e menor em tabela com muitas colunas. Acima disso, use um filtro.
            </li>
          </ul>
          <p>
            Clique no nome de uma coluna que sempre muda, como a data de alteração, para ignorá-la. A escolha fica guardada para aquela tabela. Colunas que só um lado tem e colunas
            binárias não entram na conta e aparecem listadas embaixo.
          </p>
          <p>
            <strong className="text-foreground">Gerar SQL para o destino</strong> abre uma aba com UPDATE só do que mudou e INSERT do que falta nas linhas marcadas. Nada é executado:
            confira e rode você. O que só existe no destino não vira DELETE.
          </p>
          {openStudio}
        </div>
      )
    },
    {
      id: 'database-compare-structure',
      question: 'Como saber se falta tabela, coluna ou índice em uma das bases?',
      category: CATEGORY,
      tags: ['estrutura', 'schema', 'comparar', 'coluna', 'índice', 'chave primária', 'falta', 'alter table', 'versão', 'ora-00904', 'ora-00942', 'base', 'cliente', 'homologação', 'banco'],
      answer: (
        <div className="space-y-2 text-xs leading-relaxed text-muted-foreground">
          <p>
            Na lateral, clique em <strong className="text-foreground">Comparar estrutura</strong> (ícone de colunas), escolha o destino e{' '}
            <strong className="text-foreground">Comparar todas as tabelas</strong>. Para uma tabela só, use o botão direito nela.
          </p>
          <p>
            A lista mostra as tabelas que só um lado tem e, nas outras, o que muda em colunas, valor padrão, chave primária e índices. Ordem das colunas, comentários e nome de índice
            não contam. Chaves estrangeiras, CHECK, triggers e procedures não são comparados.
          </p>
          <p>
            Marque as tabelas e use <strong className="text-foreground">Gerar SQL para o destino</strong>. Os comandos abrem numa aba, sem executar, com aviso nos que o banco pode recusar.
            O que só o destino tem nunca é apagado.
          </p>
          {openStudio}
        </div>
      )
    },
    getDatabaseSshFaq(CATEGORY, openStudio),
    {
      id: 'database-ora-02291',
      question: 'O que fazer com o erro ORA-02291 (parent key not found) e outros erros do banco?',
      category: CATEGORY,
      tags: ['ora-02291', 'ora-00001', 'ora-01400', 'ora-00942', 'parent key', 'constraint', 'chave estrangeira', 'erro', 'copiar erro', 'sql', 'oracle'],
      answer: (
        <div className="space-y-2 text-xs leading-relaxed text-muted-foreground">
          <p>
            <Code>ORA-02291</Code> quer dizer que o valor de uma chave estrangeira ainda não existe na tabela pai. Cadastre o registro lá primeiro e repita o comando. Exemplo: um
            parâmetro só entra em <Code>PCPARAMFILIAL</Code> se o nome dele já estiver em <Code>PCMETAPARAMFILIAL</Code>.
          </p>
          <p>
            O DB Studio faz essa leitura no próprio erro: consulta o catálogo, diz qual é a tabela pai, traz o SELECT para conferir e o botão{' '}
            <strong className="text-foreground">Cadastrar em ...</strong>, que abre o formulário já com o valor preenchido. Chave duplicada, coluna obrigatória vazia, valor maior que a
            coluna e tabela inexistente também vêm com <strong className="text-foreground">Como resolver</strong>.
          </p>
          <p>
            Para pedir ajuda a alguém, use <strong className="text-foreground">Copiar erro</strong> ou <strong className="text-foreground">Copiar erro e SQL</strong>.
          </p>
          {openStudio}
        </div>
      )
    }
  ];
}
