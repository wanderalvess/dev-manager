import type { TableConstraintDetail, TableDetails } from '../../../shared/types';
import type { SqlDialect } from '../../../shared/sqlStatementUtils';
import { buildLookupSql, type ColumnExpression } from './sqlDmlBuilder';
import { literalText, parseDml, valueOf, type ParsedDml } from './sqlDmlParse';
import { matchSqlError, type SqlErrorMatch } from './sqlErrorPatterns';

export interface SqlErrorSnippet {
  label: string;
  code: string;
}

export interface SqlErrorHelp {
  /** Código do banco (`ORA-02291`), quando a mensagem traz. */
  code?: string;
  title: string;
  steps: string[];
  snippets: SqlErrorSnippet[];
  /** Cadastro que falta em outra tabela: abre o formulário já com estes valores. */
  insertInto?: { table: string; values: Record<string, string> };
}

export interface SqlErrorInput {
  error: string;
  sql: string;
  dialect: SqlDialect;
  /** Catálogo da tabela do comando; sem ele a ajuda sai mais genérica. */
  details?: TableDetails | null;
}

const lastPart = (name: string) => name.split('.').pop() ?? name;
const quoted = (value: string) => `'${value.replace(/'/g, "''")}'`;

/** O dono só ajuda quando é outro schema: no próprio, `LOCAL.TABELA` é ruído. */
function shortTable(name: string, details?: TableDetails | null): string {
  const [owner, table] = name.includes('.') ? [name.split('.')[0], lastPart(name)] : ['', name];
  return owner && owner !== details?.owner ? name : table;
}

/** Tabela cujas constraints vale a pena consultar para detalhar o erro, ou null quando a mensagem já basta. */
export function tableToInspect(error: string, sql: string, dialect: SqlDialect): string | null {
  const match = matchSqlError(error);
  if (!match || !['fk-parent', 'unique', 'check'].includes(match.kind)) return null;
  return parseDml(sql, dialect)?.table ?? match.table ?? null;
}

function findConstraint(match: SqlErrorMatch, details: TableDetails | null | undefined): TableConstraintDetail | undefined {
  const name = match.constraint?.toUpperCase();
  return name ? details?.constraints.find((c) => c.name.toUpperCase() === name) : undefined;
}

function expressionsFor(columns: string[], values: Record<string, string>, renamed: string[] = columns): ColumnExpression[] | null {
  const list = columns.map((c, i): [string, string | undefined] => [renamed[i] ?? c, valueOf(values, c)]);
  return list.every(([, v]) => v !== undefined) ? (list as ColumnExpression[]) : null;
}

function helpForMissingParent(match: SqlErrorMatch, dml: ParsedDml | null, input: SqlErrorInput): Partial<SqlErrorHelp> {
  const fk = findConstraint(match, input.details);
  const refTable = fk?.refTable ?? match.refTable;
  const refColumns = fk?.refColumns ?? match.refColumns;
  const columns = fk?.columns.length ? fk.columns : match.columns;
  if (!refTable || !refColumns?.length || !columns?.length) {
    return {
      steps: [
        `O comando grava um valor que precisa existir antes em outra tabela${match.constraint ? ` (chave estrangeira ${match.constraint})` : ''}.`,
        'Descubra a tabela pai com a consulta abaixo e cadastre o registro lá primeiro.',
        'Depois rode este comando de novo.'
      ],
      snippets:
        input.dialect === 'oracle' && match.constraint
          ? [
              {
                label: 'Descobrir a tabela pai desta chave',
                code:
                  `SELECT p.OWNER, p.TABLE_NAME, pc.COLUMN_NAME\n  FROM ALL_CONSTRAINTS f\n` +
                  `  JOIN ALL_CONSTRAINTS p ON p.OWNER = f.R_OWNER AND p.CONSTRAINT_NAME = f.R_CONSTRAINT_NAME\n` +
                  `  JOIN ALL_CONS_COLUMNS pc ON pc.OWNER = p.OWNER AND pc.CONSTRAINT_NAME = p.CONSTRAINT_NAME\n` +
                  ` WHERE f.CONSTRAINT_NAME = ${quoted(match.constraint)}${match.owner ? `\n   AND f.OWNER = ${quoted(match.owner)}` : ''}`
              }
            ]
          : []
    };
  }

  const parent = shortTable(refTable, input.details);
  const pair = columns.map((c, i) => `${c} → ${parent}.${refColumns[i] ?? '?'}`).join(', ');
  const where = dml ? expressionsFor(columns, dml.values, refColumns) : null;
  const literals = columns.map((c) => literalText(dml ? valueOf(dml.values, c) : undefined));
  const shown = literals.filter((v): v is string => !!v);
  const valueLabel = shown.length > 0 ? `"${shown.join('", "')}"` : 'O valor informado';

  const snippets: SqlErrorSnippet[] = [];
  if (where) snippets.push({ label: `Conferir se já existe em ${parent}`, code: buildLookupSql(parent, where, input.dialect) });
  // Nome digitado errado é a causa mais comum: procura pelos que começam igual
  if (shown.length === 1 && columns.length === 1 && shown[0].length >= 5 && /^'/.test(valueOf(dml?.values ?? {}, columns[0]) ?? '')) {
    const prefix = shown[0].slice(0, Math.min(10, Math.ceil(shown[0].length / 2)));
    snippets.push({ label: 'Procurar nomes parecidos', code: `SELECT * FROM ${parent}\n WHERE ${refColumns[0]} LIKE ${quoted(`${prefix}%`)}` });
  }

  const values: Record<string, string> = {};
  columns.forEach((_, i) => {
    const literal = literals[i];
    // No formulário, `=` na frente é expressão do banco: um texto que começa assim precisa de outro
    if (literal && refColumns[i]) values[refColumns[i]] = literal.startsWith('=') ? `=${literal}` : literal;
  });

  return {
    title: `${valueLabel} não está cadastrado em ${parent}`,
    steps: [
      `A chave estrangeira ${match.constraint ?? ''} exige que o valor já exista na tabela pai: ${pair}.`.replace('  ', ' '),
      `Confira se o valor está escrito certo, comparando com os que já existem em ${parent}.`,
      `Se estiver certo, cadastre primeiro em ${parent} e depois rode este comando de novo.`
    ],
    snippets,
    insertInto: { table: parent, values }
  };
}

function helpForDuplicate(match: SqlErrorMatch, dml: ParsedDml | null, input: SqlErrorInput): Partial<SqlErrorHelp> {
  const name = match.constraint?.toUpperCase();
  // No Oracle a regra pode ser só um índice único, sem constraint
  const columns =
    findConstraint(match, input.details)?.columns ?? input.details?.indexes.find((i) => i.name.toUpperCase() === name)?.columns ?? match.columns;
  const where = dml && columns?.length ? expressionsFor(columns, dml.values) : null;
  const table = dml?.table ?? match.table;
  return {
    title: columns?.length ? `Já existe um registro com o mesmo ${columns.join(' + ')}` : undefined,
    steps: [
      `A regra ${match.constraint ?? 'de unicidade'} não aceita repetir ${columns?.length ? columns.join(' + ') : 'estes valores'}${table ? ` em ${table}` : ''}.`,
      'Para mudar o registro que já existe, use UPDATE em vez de INSERT.',
      'Para criar outro, troque o valor da chave.'
    ],
    snippets: where && table ? [{ label: 'Ver o registro que já existe', code: buildLookupSql(table, where, input.dialect) }] : []
  };
}

function helpForChild(match: SqlErrorMatch, input: SqlErrorInput): Partial<SqlErrorHelp> {
  const code =
    input.dialect === 'oracle' && match.constraint
      ? `SELECT OWNER, TABLE_NAME FROM ALL_CONSTRAINTS\n WHERE CONSTRAINT_NAME = ${quoted(match.constraint)}${match.owner ? `\n   AND OWNER = ${quoted(match.owner)}` : ''}`
      : null;
  return {
    steps: [
      `Outra tabela${match.childTable ? ` (${match.childTable})` : ''} ainda tem registros ligados a este${match.constraint ? `, pela chave ${match.constraint}` : ''}.`,
      'Apague ou altere primeiro os registros filhos e depois repita o comando.'
    ],
    snippets: code ? [{ label: 'Descobrir a tabela filha', code }] : []
  };
}

function helpForMissingObject(match: SqlErrorMatch, dml: ParsedDml | null, input: SqlErrorInput): Partial<SqlErrorHelp> {
  const fromClause = /\b(?:FROM|JOIN|INTO|UPDATE|TABLE)\s+([\w$#".]+)/i.exec(input.sql)?.[1]?.replace(/"/g, '');
  const name = match.table ?? dml?.table ?? fromClause;
  const bare = name ? lastPart(name) : undefined;
  const catalog =
    input.dialect === 'oracle'
      ? `SELECT OWNER, OBJECT_NAME, OBJECT_TYPE FROM ALL_OBJECTS\n WHERE OBJECT_NAME = ${quoted((bare ?? '').toUpperCase())}`
      : `SELECT table_schema, table_name FROM information_schema.tables\n WHERE LOWER(table_name) = ${quoted((bare ?? '').toLowerCase())}`;
  return {
    title: name ? `${name} não foi encontrada neste banco` : undefined,
    steps: [
      'Confira se o nome está certo e se a aba está na conexão que você queria.',
      'Se a tabela for de outro usuário, use DONO.TABELA ou peça a permissão de leitura.'
    ],
    snippets: bare ? [{ label: `Procurar ${bare} em todos os schemas`, code: catalog }] : []
  };
}

function helpForMissingColumn(match: SqlErrorMatch, dml: ParsedDml | null, input: SqlErrorInput): Partial<SqlErrorHelp> {
  const table = dml?.table ?? /\bFROM\s+([\w$#".]+)/i.exec(input.sql)?.[1]?.replace(/"/g, '');
  const code =
    input.dialect === 'oracle'
      ? `SELECT COLUMN_NAME, DATA_TYPE FROM ALL_TAB_COLUMNS\n WHERE TABLE_NAME = ${quoted(lastPart(table ?? '').toUpperCase())}\n ORDER BY COLUMN_ID`
      : `SELECT column_name, data_type FROM information_schema.columns\n WHERE LOWER(table_name) = ${quoted(lastPart(table ?? '').toLowerCase())}\n ORDER BY ordinal_position`;
  return {
    title: match.column ? `A coluna ${match.column} não existe` : undefined,
    steps: [
      'Confira o nome da coluna (F4 com o cursor na tabela mostra todas).',
      'Se era para ser um texto, coloque entre aspas simples: \'valor\'. Aspas duplas são só para nomes.'
    ],
    snippets: table ? [{ label: `Listar as colunas de ${lastPart(table)}`, code }] : []
  };
}

/** O que o erro quer dizer e como resolver, ou null quando a mensagem não é conhecida. */
export function buildSqlErrorHelp(input: SqlErrorInput): SqlErrorHelp | null {
  const match = matchSqlError(input.error);
  if (!match) return null;
  const dml = parseDml(input.sql, input.dialect);

  let specific: Partial<SqlErrorHelp> = {};
  if (match.kind === 'fk-parent') specific = helpForMissingParent(match, dml, input);
  else if (match.kind === 'fk-child') specific = helpForChild(match, input);
  else if (match.kind === 'unique') specific = helpForDuplicate(match, dml, input);
  else if (match.kind === 'missing-object') specific = helpForMissingObject(match, dml, input);
  else if (match.kind === 'missing-column') specific = helpForMissingColumn(match, dml, input);
  else if (match.kind === 'check') {
    const condition = findConstraint(match, input.details)?.condition;
    if (condition) specific = { steps: [`A regra ${match.constraint} só aceita: ${condition}.`, 'Ajuste o valor e rode de novo.'] };
  }

  return {
    code: match.code,
    title: specific.title ?? match.title,
    steps: specific.steps ?? match.steps,
    snippets: specific.snippets ?? match.snippets ?? [],
    insertInto: specific.insertInto
  };
}
