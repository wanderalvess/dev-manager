import type { SqlDialect } from '../../../shared/sqlStatementUtils';

/** Família do tipo da coluna: decide se o valor vai solto, entre aspas ou dentro de TO_DATE. */
export type ColumnFamily = 'number' | 'date' | 'timestamp' | 'timestamptz' | 'boolean' | 'binary' | 'array' | 'text';

const NUMBER_TYPE =
  /^(number|numeric|decimal|dec|integer|int|int2|int4|int8|bigint|smallint|tinyint|mediumint|float|float4|float8|real|double|money|serial|bigserial|binary_float|binary_double|year)\b/;

export function columnFamily(type: string | undefined): ColumnFamily {
  const t = (type ?? '').trim().toLowerCase();
  if (/\[\]$|^array$/.test(t)) return 'array';
  if (NUMBER_TYPE.test(t)) return 'number';
  if (/^date\b/.test(t) && !t.startsWith('datetime')) return 'date';
  if (/^timestamp.*with (local )?time zone|^timestamptz/.test(t)) return 'timestamptz';
  if (/^(timestamp|datetime)/.test(t)) return 'timestamp';
  if (/^bool/.test(t)) return 'boolean';
  if (/^(blob|tinyblob|mediumblob|longblob|bytea|raw|long raw|bfile|binary|varbinary)\b/.test(t)) return 'binary';
  return 'text';
}

export interface LiteralContext {
  dialect: SqlDialect;
  /**
   * A grade recebe datas em ISO UTC, gerado no fuso de quem leu o banco. No aplicativo é a mesma máquina e dá para voltar
   * à hora local; no modo web o servidor pode estar em outro fuso, e converter gravaria a hora errada sem avisar.
   */
  convertIsoDates: boolean;
}

const ISO_UTC = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?Z$/;

export const isIsoUtc = (value: unknown): value is string => typeof value === 'string' && ISO_UTC.test(value);

/** Texto que o banco devolve no lugar de um binário (ver `sanitizeDbValue`): não dá para regravar. */
export const isBinaryPlaceholder = (value: unknown): boolean =>
  typeof value === 'string' && /^\[(BLOB \d+ bytes|LOB Stream)\]$/.test(value);

const pad = (n: number, w = 2) => String(n).padStart(w, '0');

/** ISO UTC → `AAAA-MM-DD HH:MM:SS[.mmm]` na hora local. */
export function isoToLocalText(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  const base = `${pad(d.getFullYear(), 4)}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
  return d.getMilliseconds() ? `${base}.${pad(d.getMilliseconds(), 3)}` : base;
}

/** Aceita `AAAA-MM-DD` ou `DD/MM/AAAA`, com hora opcional, e devolve `{ day, time }` já no formato do banco. */
export function parseDateText(raw: string): { day: string; time: string; ms: string } | null {
  const m = /^(?:(\d{4})-(\d{2})-(\d{2})|(\d{1,2})\/(\d{1,2})\/(\d{4}))(?:[T ](\d{1,2}):(\d{2})(?::(\d{2})(?:\.(\d{1,6}))?)?)?$/.exec(raw.trim());
  if (!m) return null;
  const [y, mo, d] = m[1] ? [m[1], m[2], m[3]] : [m[6], pad(Number(m[5])), pad(Number(m[4]))];
  const probe = new Date(Number(y), Number(mo) - 1, Number(d));
  // 31/02 vira 02/03 no Date: compara para recusar dia que não existe
  if (probe.getMonth() !== Number(mo) - 1 || probe.getDate() !== Number(d)) return null;
  if (Number(m[7] ?? 0) > 23 || Number(m[8] ?? 0) > 59 || Number(m[9] ?? 0) > 59) return null;
  const time = m[7] ? `${pad(Number(m[7]))}:${m[8]}:${m[9] ?? '00'}` : '00:00:00';
  return { day: `${y}-${mo}-${d}`, time, ms: (m[10] ?? '').slice(0, 3).padEnd(m[10] ? 3 : 0, '0') };
}

const ORACLE_LITERAL_CHUNK = 1000;

function textLiteral(value: string, dialect: SqlDialect): string {
  if (dialect === 'mysql') return `'${value.replace(/\\/g, '\\\\').replace(/'/g, "''")}'`;
  // Oracle recusa literal acima de 4000 bytes (ORA-01704): textos longos são montados em pedaços
  if (dialect === 'oracle' && new TextEncoder().encode(value).length > 4000) {
    const chunks: string[] = [];
    const chars = Array.from(value);
    for (let i = 0; i < chars.length; i += ORACLE_LITERAL_CHUNK) {
      chunks.push(`TO_CLOB('${chars.slice(i, i + ORACLE_LITERAL_CHUNK).join('').replace(/'/g, "''")}')`);
    }
    return chunks.join(' || ');
  }
  return `'${value.replace(/'/g, "''")}'`;
}

function dateLiteral(value: string, family: ColumnFamily, ctx: LiteralContext): string {
  if (isIsoUtc(value)) {
    if (family === 'timestamptz') {
      if (ctx.dialect !== 'oracle') return `'${value}'`;
      const [day, rest] = value.slice(0, -1).split('T');
      const [time, ms = ''] = rest.split('.');
      return `TO_TIMESTAMP_TZ('${day} ${time}.${ms.slice(0, 3).padEnd(3, '0')} +00:00', 'YYYY-MM-DD HH24:MI:SS.FF3 TZH:TZM')`;
    }
    if (!ctx.convertIsoDates) return `'${value}'`;
    value = isoToLocalText(value);
  }
  const parsed = parseDateText(value);
  if (!parsed) return textLiteral(value, ctx.dialect);
  const { day, time, ms } = parsed;

  if (ctx.dialect === 'oracle') {
    if (family === 'date' || !ms) {
      return time === '00:00:00' ? `TO_DATE('${day}', 'YYYY-MM-DD')` : `TO_DATE('${day} ${time}', 'YYYY-MM-DD HH24:MI:SS')`;
    }
    return `TO_TIMESTAMP('${day} ${time}.${ms}', 'YYYY-MM-DD HH24:MI:SS.FF3')`;
  }
  if (family === 'date') return `'${day}'`;
  return `'${day} ${time}${ms ? `.${ms}` : ''}'`;
}

/** Valor da grade (ou digitado) como literal SQL do banco, conforme o tipo da coluna. */
export function toSqlLiteral(value: unknown, type: string | undefined, ctx: LiteralContext): string {
  if (value === null || value === undefined) return 'NULL';
  const family = columnFamily(type);

  if (typeof value === 'boolean') {
    if (ctx.dialect === 'postgres') return value ? 'TRUE' : 'FALSE';
    return value ? '1' : '0';
  }
  if (typeof value === 'number') return family === 'text' && type ? `'${value}'` : String(value);
  if (Array.isArray(value) && family === 'array') {
    const items = value.map((v) => (v === null ? 'NULL' : `"${String(v).replace(/\\/g, '\\\\').replace(/"/g, '\\"')}"`));
    return textLiteral(`{${items.join(',')}}`, ctx.dialect);
  }
  if (typeof value === 'object') return textLiteral(JSON.stringify(value), ctx.dialect);

  const text = String(value);
  if (family === 'number') {
    const clean = text.trim();
    if (/^-?\d+(\.\d+)?([eE][+-]?\d+)?$/.test(clean)) return clean;
    // Decimal digitado em português
    if (/^-?\d+,\d+$/.test(clean)) return clean.replace(',', '.');
    return textLiteral(text, ctx.dialect);
  }
  if (family === 'date' || family === 'timestamp' || family === 'timestamptz') return dateLiteral(text, family, ctx);
  // Resultado sem tipo conhecido (JOIN, cálculo): só trata como data o que veio como data do banco
  if (!type && isIsoUtc(text)) return dateLiteral(text, 'timestamp', ctx);
  return textLiteral(text, ctx.dialect);
}
