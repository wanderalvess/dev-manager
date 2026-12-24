import React from 'react';
import type { FaqItem } from '../helpData';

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
