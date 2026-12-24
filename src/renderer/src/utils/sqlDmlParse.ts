import { stripLeadingComments, type SqlDialect } from '../../../shared/sqlStatementUtils';
import { foldIdentifier } from '../../../shared/sqlIdentifierUtils';

export interface ParsedDml {
  verb: 'INSERT' | 'UPDATE' | 'DELETE';
  /** Nome como o banco o guarda, sem aspas (`OWNER.TABELA`). */
  table: string;
  /** Coluna (sem aspas) → valor como texto SQL. Vazio quando não dá para ler com certeza. */
  values: Record<string, string>;
}

const NAME = '(?:"[^"]+"|`[^`]+`|[A-Za-z_][\\w$#]*)';
const TABLE = `${NAME}(?:\\s*\\.\\s*${NAME})*`;

/**
 * Divide pelo separador só no nível de fora: ignora o que está entre aspas ou parênteses. Para no `)` que fecha o
 * parêntese já aberto por quem chamou (ou em `stopWord` no nível de fora) e devolve onde parou.
 */
function splitTopLevel(text: string, start: number, stopWord?: RegExp): { parts: string[]; end: number } {
  const parts: string[] = [];
  let depth = 0;
  let from = start;
  let i = start;
  while (i < text.length) {
    const ch = text[i];
    if (ch === "'" || ch === '"' || ch === '`') {
      i++;
      // Aspa dobrada ('') reabre na volta seguinte do laço, então o resultado é o mesmo
      while (i < text.length && text[i] !== ch) i++;
    } else if (ch === '(') {
      depth++;
    } else if (ch === ')') {
      if (depth === 0) break;
      depth--;
    } else if (depth === 0 && ch === ',') {
      parts.push(text.slice(from, i).trim());
      from = i + 1;
    } else if (depth === 0 && ch === ';') {
      break;
    } else if (depth === 0 && stopWord && /\s/.test(ch) && stopWord.test(text.slice(i + 1))) {
      break;
    }
    i++;
  }
  parts.push(text.slice(from, i).trim());
  return { parts, end: i };
}

/** Lê a tabela e os valores de um INSERT/UPDATE/DELETE simples, para explicar o erro que o banco devolveu. */
export function parseDml(sql: string, dialect: SqlDialect): ParsedDml | null {
  const stored = (name: string) => foldIdentifier(name, dialect);
  const text = stripLeadingComments(sql.trim());

  const insert = new RegExp(`^INSERT\\s+INTO\\s+(${TABLE})\\s*(\\()?`, 'i').exec(text);
  if (insert) {
    const result: ParsedDml = { verb: 'INSERT', table: stored(insert[1]), values: {} };
    if (!insert[2]) return result;
    const columns = splitTopLevel(text, insert[0].length);
    const valuesHead = /^\)\s*VALUES\s*\(/i.exec(text.slice(columns.end));
    if (!valuesHead) return result;
    const values = splitTopLevel(text, columns.end + valuesHead[0].length);
    if (columns.parts.length !== values.parts.length) return result;
    columns.parts.forEach((c, i) => {
      result.values[stored(c)] = values.parts[i];
    });
    return result;
  }

  const update = new RegExp(`^UPDATE\\s+(${TABLE})(?:\\s+(?!SET\\b)\\w+)?\\s+SET\\s+`, 'i').exec(text);
  if (update) {
    const result: ParsedDml = { verb: 'UPDATE', table: stored(update[1]), values: {} };
    for (const part of splitTopLevel(text, update[0].length, /^WHERE\b/i).parts) {
      const m = new RegExp(`^(?:\\w+\\s*\\.\\s*)?(${NAME})\\s*=\\s*([\\s\\S]+)$`).exec(part);
      if (m) result.values[stored(m[1])] = m[2].trim();
    }
    return result;
  }

  const del = new RegExp(`^DELETE\\s+(?:FROM\\s+)?(${TABLE})`, 'i').exec(text);
  return del ? { verb: 'DELETE', table: stored(del[1]), values: {} } : null;
}

/** Valor de `values` sem diferenciar maiúsculas (o editor aceita `nome`, o catálogo devolve `NOME`). */
export function valueOf(values: Record<string, string>, column: string): string | undefined {
  const key = Object.keys(values).find((k) => k.toUpperCase() === column.toUpperCase());
  return key === undefined ? undefined : values[key];
}

/** `'It''s'` → `It's` e `10` → `10`; NULL, parâmetro ou expressão (`NVL(...)`) não têm um valor conhecido. */
export function literalText(sqlValue: string | undefined): string | undefined {
  if (sqlValue === undefined) return undefined;
  const m = /^'((?:''|[^'])*)'$/.exec(sqlValue);
  if (m) return m[1].replace(/''/g, "'");
  return /^-?\d+(\.\d+)?$/.test(sqlValue) ? sqlValue : undefined;
}
