/** Formatos de data que já vêm no Excel, sem estar descritos no arquivo. */
const isBuiltInDate = (format: number): boolean =>
  (format >= 14 && format <= 22) || (format >= 27 && format <= 36) || (format >= 45 && format <= 47) || (format >= 50 && format <= 58);

export function isDateFormat(format: number, custom: string | undefined): boolean {
  if (custom === undefined) return isBuiltInDate(format);
  const pattern = custom.replace(/"[^"]*"|\\.|[_*]./g, '').replace(/\[(?![hms]+\])[^\]]*\]/gi, '');
  return /[dmyhs]/i.test(pattern);
}

const DAY_MS = 86_400_000;
const pad = (value: number): string => String(value).padStart(2, '0');

/** Data do Excel como o Windows em português mostra. `from1904` é a contagem dos arquivos criados no Mac. */
export function formatExcelDate(serial: number, from1904: boolean): string {
  // O Excel conta um 29/02/1900 que não existiu.
  const days = from1904 ? serial + 1462 : serial < 60 ? serial + 1 : serial;
  const date = new Date(Date.UTC(1899, 11, 30) + Math.round(days * 86_400) * 1000);
  const time = `${pad(date.getUTCHours())}:${pad(date.getUTCMinutes())}:${pad(date.getUTCSeconds())}`;
  if (serial >= 0 && serial < 1) return time;
  const day = `${pad(date.getUTCDate())}/${pad(date.getUTCMonth() + 1)}/${date.getUTCFullYear()}`;
  return date.getTime() % DAY_MS === 0 ? day : `${day} ${time}`;
}

const ERRORS = new Map([
  [0x00, '#NULL!'], [0x07, '#DIV/0!'], [0x0f, '#VALUE!'], [0x17, '#REF!'], [0x1d, '#NAME?'], [0x24, '#NUM!'], [0x2a, '#N/A']
]);

export const formatExcelError = (code: number): string => ERRORS.get(code) ?? '#ERRO!';
