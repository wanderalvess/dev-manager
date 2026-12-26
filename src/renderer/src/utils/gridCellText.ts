import { columnFamily, isIsoUtc, isoToLocalText, parseDateText } from '../../../shared/sqlLiteral';

const TEMPORAL = new Set(['date', 'timestamp', 'timestamptz']);

export const isTemporalType = (type: string | undefined): boolean => TEMPORAL.has(columnFamily(type));

/** `AAAA-MM-DD HH:MM:SS` → `DD/MM/AAAA HH:MM:SS`; meia-noite mostra só o dia. */
export function toBrazilianDate(local: string): string {
  const [day, time = ''] = local.split(' ');
  const [y, m, d] = day.split('-');
  const date = `${d}/${m}/${y}`;
  return !time || time === '00:00:00' ? date : `${date} ${time}`;
}

export interface GridFormat {
  /** Texto da célula como a pessoa lê, busca e copia. NULL vira vazio. */
  text: (column: string, value: unknown) => string;
  /** Data da célula na hora local, `AAAA-MM-DD HH:MM:SS[.mmm]`; null quando o valor não é uma data. */
  localDate: (column: string, value: unknown) => string | null;
}

/**
 * O banco chega à tela com as datas em ISO UTC, gerado no fuso de quem leu. Mostrar assim troca a hora (e às vezes o dia).
 * `types` só existe quando o resultado é de uma tabela conhecida: sem ele, só é data o que tem cara de data do driver.
 * `convertIsoDates` é falso no modo web, em que o servidor pode estar em outro fuso: lá o texto fica como veio.
 */
export function createGridFormat(types: Record<string, string | undefined>, convertIsoDates: boolean): GridFormat {
  const localDate = (column: string, value: unknown): string | null => {
    if (typeof value !== 'string') return null;
    const type = types[column];
    if (type && !isTemporalType(type)) return null;
    if (isIsoUtc(value)) return convertIsoDates ? isoToLocalText(value) : null;
    // Alteração ainda não gravada: a pessoa digitou a data e ela já está na hora local
    const typed = type ? parseDateText(value) : null;
    return typed ? `${typed.day} ${typed.time}${typed.ms ? `.${typed.ms}` : ''}` : null;
  };

  const text = (column: string, value: unknown): string => {
    if (value === null || value === undefined) return '';
    const date = localDate(column, value);
    if (date) return toBrazilianDate(date);
    return typeof value === 'object' ? JSON.stringify(value) : String(value);
  };

  return { text, localDate };
}

export const RAW_FORMAT: GridFormat = createGridFormat({}, false);
