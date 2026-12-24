export type LogLevelFilter = 'ALL' | 'ERROR' | 'WARN' | 'INFO' | 'DEBUG';

export interface LogLevelCounts {
  errorCount: number;
  warnCount: number;
  infoCount: number;
  debugCount: number;
}

export type LogRowKind = 'error' | 'warn' | 'info' | 'debug' | 'plain';

export const isErrorLine = (line: string): boolean => {
  const upper = line.toUpperCase();
  return upper.includes('ERROR') || upper.includes('FATAL') || upper.includes('EXCEPTION');
};

export const matchesLevel = (line: string, level: LogLevelFilter): boolean => {
  const upper = line.toUpperCase();
  if (level === 'ERROR') {
    return upper.includes('ERROR') || upper.includes('FATAL') || upper.includes('EXCEPTION') || upper.includes('CAUSED BY:');
  }
  if (level === 'WARN') return upper.includes('WARN');
  if (level === 'INFO') return upper.includes('INFO');
  if (level === 'DEBUG') return upper.includes('DEBUG') || upper.includes('TRACE');
  return true;
};

/** Erros entre as linhas exibidas, pela posição delas na lista completa (a mesma usada para rolar e destacar). */
export const findErrorIndices = (lines: { text: string; originalIndex: number }[]): number[] =>
  lines.filter((line) => isErrorLine(line.text)).map((line) => line.originalIndex);

export const countLogLevels = (lines: string[]): LogLevelCounts => {
  let errorCount = 0;
  let warnCount = 0;
  let infoCount = 0;
  let debugCount = 0;

  for (const l of lines) {
    const upper = l.toUpperCase();
    if (isErrorLine(l)) errorCount++;
    else if (upper.includes('WARN')) warnCount++;
    else if (upper.includes('INFO')) infoCount++;
    else if (upper.includes('DEBUG') || upper.includes('TRACE')) debugCount++;
  }

  return { errorCount, warnCount, infoCount, debugCount };
};

export const getLogRowKind = (line: string): LogRowKind => {
  const upper = line.toUpperCase();
  if (isErrorLine(line)) return 'error';
  if (upper.includes('WARN') || upper.includes('WARNING')) return 'warn';
  if (upper.includes('INFO')) return 'info';
  if (upper.includes('DEBUG') || upper.includes('TRACE')) return 'debug';
  return 'plain';
};

export const isStackTraceLine = (line: string): boolean => {
  const trimmed = line.trimStart();
  return trimmed.startsWith('at ') || trimmed.startsWith('... ') || trimmed.startsWith('Caused by:');
};

export const isSystemNoticeLine = (line: string): boolean => line.startsWith('--- [');

/** Calcula o próximo/anterior índice de erro com navegação circular. */
export const pickNextErrorIndex = (
  errorIndices: number[],
  current: number,
  direction: 'next' | 'prev'
): number => {
  if (errorIndices.length === 0) return -1;
  if (direction === 'next') {
    const found = errorIndices.find((idx) => idx > current);
    return found !== undefined ? found : errorIndices[0];
  }
  const found = [...errorIndices].reverse().find((idx) => idx < current);
  return found !== undefined ? found : errorIndices[errorIndices.length - 1];
};

export const formatFileSize = (bytes: number): string => {
  if (bytes === 0) return '0 B';
  const k = 1024;
  const sizes = ['B', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
};

export const buildLogExportFileName = (sourceId: string, now: Date = new Date()): string =>
  `${sourceId}-log-${now.toISOString().slice(0, 19).replace(/[:T]/g, '-')}.txt`;

export const escapeRegExp = (value: string): string => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
