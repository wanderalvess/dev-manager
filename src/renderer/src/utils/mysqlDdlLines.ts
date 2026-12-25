/** Linhas do SHOW CREATE TABLE. O catálogo do MySQL não traz tudo (AUTO_INCREMENT, ON UPDATE, aspas do padrão); este texto traz. */
export interface MysqlDdlLines {
  /** Coluna → definição completa, sem o nome. */
  columns: Map<string, string>;
  /** Índice → linha pronta para `ALTER TABLE ... ADD`. */
  keys: Map<string, string>;
}

const NAME = '`((?:[^`]|``)+)`';
const unquote = (name: string): string => name.replace(/``/g, '`');

export function parseMysqlDdl(ddl: string): MysqlDdlLines {
  const result: MysqlDdlLines = { columns: new Map(), keys: new Map() };
  for (const raw of ddl.split(/\r?\n/)) {
    const line = raw.trim().replace(/,$/, '');
    const column = new RegExp(`^${NAME}\\s+(.+)$`).exec(line);
    if (column) result.columns.set(unquote(column[1]), column[2]);
    const key = new RegExp(`^(?:UNIQUE |FULLTEXT |SPATIAL )?KEY ${NAME}`).exec(line);
    if (key) result.keys.set(unquote(key[1]), line);
  }
  return result;
}

/** CREATE TABLE sem as chaves estrangeiras (a tabela de lá pode ainda não existir) nem o contador da origem. */
export function portableMysqlDdl(ddl: string): string {
  const lines = ddl.trim().replace(/;$/, '').split(/\r?\n/).filter((l) => !/^\s*CONSTRAINT .+ FOREIGN KEY /.test(l));
  const last = lines.length - 1;
  return lines
    .map((l, i) => {
      if (i === last) return l.replace(/ AUTO_INCREMENT=\d+/, '');
      return i === last - 1 ? l.replace(/,\s*$/, '') : l;
    })
    .join('\n');
}
