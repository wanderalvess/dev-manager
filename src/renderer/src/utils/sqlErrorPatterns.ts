/** Reconhece os erros mais comuns do Oracle, PostgreSQL e MySQL e separa os nomes citados na mensagem. */

export type SqlErrorKind =
  | 'fk-parent'
  | 'fk-child'
  | 'unique'
  | 'not-null'
  | 'check'
  | 'missing-object'
  | 'missing-column'
  | 'other';

export interface SqlErrorMatch {
  kind: SqlErrorKind;
  code?: string;
  title: string;
  steps: string[];
  snippets?: Array<{ label: string; code: string }>;
  owner?: string;
  constraint?: string;
  table?: string;
  column?: string;
  columns?: string[];
  refTable?: string;
  refColumns?: string[];
  childTable?: string;
}

type Draft = Omit<SqlErrorMatch, 'code'>;
interface Pattern {
  test: RegExp;
  build: (match: RegExpExecArray, message: string) => Draft;
}

/** `(LOCAL.PCPARAMFILIAL_FK1)`: vale também com o servidor em português, que só traduz o texto em volta. */
const ORACLE_CONSTRAINT = /\(([\w$#]+)\.([\w$#]+)\)/;
const ORACLE_COLUMN = /"([^"]+)"\."([^"]+)"\."([^"]+)"/;

const oracleConstraint = (message: string) => {
  const m = ORACLE_CONSTRAINT.exec(message);
  return m ? { owner: m[1], constraint: m[2] } : {};
};

const nameList = (raw: string) => raw.split(',').map((c) => c.replace(/["`]/g, '').trim());

const FK_PARENT: Draft = { kind: 'fk-parent', title: 'O valor precisa existir antes em outra tabela', steps: [] };
const FK_CHILD: Draft = { kind: 'fk-child', title: 'Há registros filhos ligados a este', steps: [] };
const UNIQUE: Draft = { kind: 'unique', title: 'Já existe um registro com esta chave', steps: [] };
const MISSING_OBJECT: Draft = { kind: 'missing-object', title: 'Tabela ou view não encontrada', steps: [] };
const MISSING_COLUMN: Draft = { kind: 'missing-column', title: 'Coluna não encontrada', steps: [] };
const CHECK: Draft = { kind: 'check', title: 'O valor não passa numa regra da tabela', steps: ['A tabela tem uma regra (CHECK) que limita os valores aceitos.', 'Veja a regra em Descrever → Constraints e ajuste o valor.'] };

const notNull = (column: string | undefined, table?: string): Draft => ({
  kind: 'not-null',
  title: column ? `A coluna ${column} é obrigatória` : 'Falta o valor de uma coluna obrigatória',
  steps: [`Informe um valor para ${column ?? 'a coluna'} no comando.`, 'No formulário "Inserir registro" (botão direito na tabela), as obrigatórias aparecem marcadas.'],
  column,
  table
});

const tooLong = (column: string | undefined, max?: string, actual?: string): Draft => ({
  kind: 'other',
  title: column ? `O valor é maior do que cabe em ${column}` : 'O valor é maior do que cabe na coluna',
  steps: [max ? `A coluna aceita até ${max} caracteres${actual ? ` e o valor tem ${actual}` : ''}.` : 'Confira o tamanho da coluna em Descrever.', 'Encurte o valor e rode de novo.'],
  column
});

const badDate: Draft = {
  kind: 'other',
  title: 'A data não está no formato esperado',
  steps: ['Informe o formato da data no próprio comando, com TO_DATE, em vez de depender da configuração do banco.'],
  snippets: [{ label: 'Exemplo de data no Oracle', code: "TO_DATE('31/12/2026 14:30:00', 'DD/MM/YYYY HH24:MI:SS')" }]
};

const locked: Draft = {
  kind: 'other',
  title: 'O registro está travado por outra sessão',
  steps: [
    'Outra sessão alterou estas linhas e ainda não fez commit nem rollback. Pode ser outra aba sua no modo Manual.',
    'A aba Travas, ao lado do Statement Tracer, mostra qual é a sessão.',
    'Conclua a transação pendente (F11 confirma, F12 desfaz) ou espere a outra sessão terminar.'
  ]
};

const syntax: Draft = {
  kind: 'other',
  title: 'O comando tem um erro de escrita',
  steps: [
    'Confira vírgula sobrando ou faltando, parênteses e aspas perto do ponto indicado.',
    'Com mais de um comando no editor, separe-os com ";" e use Script (F5), ou selecione só o que quer rodar.'
  ]
};

const PATTERNS: Pattern[] = [
  // Oracle
  { test: /ORA-02291/, build: (_, msg) => ({ ...FK_PARENT, ...oracleConstraint(msg) }) },
  { test: /ORA-02292/, build: (_, msg) => ({ ...FK_CHILD, ...oracleConstraint(msg) }) },
  { test: /ORA-00001/, build: (_, msg) => ({ ...UNIQUE, ...oracleConstraint(msg) }) },
  { test: /ORA-02290/, build: (_, msg) => ({ ...CHECK, ...oracleConstraint(msg) }) },
  {
    test: /ORA-0140[07]/,
    build: (_, msg) => {
      const m = ORACLE_COLUMN.exec(msg);
      return notNull(m?.[3], m?.[2]);
    }
  },
  {
    test: /ORA-12899/,
    build: (_, msg) => {
      const sizes = /\(\D*(\d+)\D+(\d+)\)/.exec(msg);
      return tooLong(ORACLE_COLUMN.exec(msg)?.[3], sizes?.[2], sizes?.[1]);
    }
  },
  { test: /ORA-00942/, build: () => MISSING_OBJECT },
  { test: /ORA-00904/, build: (_, msg) => ({ ...MISSING_COLUMN, column: /ORA-00904:\s*((?:"[^"]+"\.?)+)/.exec(msg)?.[1].replace(/"/g, '') }) },
  { test: /ORA-01722/, build: () => ({ kind: 'other', title: 'Texto onde o banco espera um número', steps: ['Uma coluna numérica recebeu (ou foi comparada com) um texto.', 'Use ponto como separador decimal e confira se os valores estão na ordem das colunas.'] }) },
  { test: /ORA-(01861|01843|01830|01858|01847|01840|01841)/, build: () => badDate },
  { test: /ORA-(00054|30006|00060)/, build: () => locked },
  { test: /ORA-01031/, build: () => ({ kind: 'other', title: 'O usuário da conexão não tem permissão', steps: ['Rode com o usuário dono do objeto ou peça o GRANT a quem administra o banco.'] }) },
  { test: /ORA-20\d{3}/, build: () => ({ kind: 'other', title: 'O banco recusou por uma regra própria', steps: ['A mensagem vem de uma trigger ou procedure do sistema, não do Oracle.', 'Em Descrever → Triggers dá para ver quais rodam nesta tabela.'] }) },
  { test: /ORA-(009(00|01|06|07|11|17|20|21|22|23|33|36)|01756)/, build: () => syntax },
  // PostgreSQL
  {
    test: /update or delete on table "([^"]+)" violates foreign key constraint "([^"]+)" on table "([^"]+)"/,
    build: (m) => ({ ...FK_CHILD, table: m[1], constraint: m[2], childTable: m[3] })
  },
  { test: /insert or update on table "([^"]+)" violates foreign key constraint "([^"]+)"/, build: (m) => ({ ...FK_PARENT, table: m[1], constraint: m[2] }) },
  { test: /duplicate key value violates unique constraint "([^"]+)"/, build: (m) => ({ ...UNIQUE, constraint: m[1] }) },
  { test: /null value in column "([^"]+)"(?: of relation "([^"]+)")?/, build: (m) => notNull(m[1], m[2]) },
  { test: /relation "([^"]+)".* violates check constraint "([^"]+)"/, build: (m) => ({ ...CHECK, table: m[1], constraint: m[2] }) },
  { test: /value too long for type \D*\((\d+)\)/, build: (m) => tooLong(undefined, m[1]) },
  { test: /column "([^"]+)"(?: of relation "[^"]+")? does not exist|column (\S+) does not exist/, build: (m) => ({ ...MISSING_COLUMN, column: m[1] ?? m[2] }) },
  { test: /relation "([^"]+)" does not exist/, build: (m) => ({ ...MISSING_OBJECT, table: m[1] }) },
  { test: /current transaction is aborted/, build: () => ({ kind: 'other', title: 'A transação foi interrompida por um erro anterior', steps: ['Use Rollback (F12) para limpar a transação e rode de novo.'] }) },
  // MySQL
  {
    test: /Cannot add or update a child row.*?CONSTRAINT `([^`]+)` FOREIGN KEY \(([^)]+)\) REFERENCES `([^`]+)`(?:\.`([^`]+)`)? \(([^)]+)\)/s,
    build: (m) => ({ ...FK_PARENT, constraint: m[1], columns: nameList(m[2]), refTable: m[4] ?? m[3], refColumns: nameList(m[5]) })
  },
  { test: /Cannot delete or update a parent row.*?\(`[^`]+`\.`([^`]+)`, CONSTRAINT `([^`]+)`/s, build: (m) => ({ ...FK_CHILD, childTable: m[1], constraint: m[2] }) },
  { test: /Duplicate entry '.*' for key '(?:[^'.]+\.)?([^']+)'/s, build: (m) => ({ ...UNIQUE, constraint: m[1] }) },
  { test: /Column '([^']+)' cannot be null|Field '([^']+)' doesn't have a default value/, build: (m) => notNull(m[1] ?? m[2]) },
  { test: /Data too long for column '([^']+)'/, build: (m) => tooLong(m[1]) },
  { test: /Table '([^']+)' doesn't exist/, build: (m) => ({ ...MISSING_OBJECT, table: m[1] }) },
  { test: /Unknown column '([^']+)'/, build: (m) => ({ ...MISSING_COLUMN, column: m[1] }) },
  { test: /syntax error at or near|You have an error in your SQL syntax/, build: () => syntax }
];

export function matchSqlError(message: string): SqlErrorMatch | null {
  for (const pattern of PATTERNS) {
    const found = pattern.test.exec(message);
    if (found) return { ...pattern.build(found, message), code: /\b(?:ORA|NJS|DPI|PLS)-\d{4,5}/.exec(message)?.[0] };
  }
  return null;
}
