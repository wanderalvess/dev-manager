import yaml from 'js-yaml';
import type { SpecFormat, SpecIssue, SpecObject } from './specTypes';

export interface ParsedSpecText {
  format: SpecFormat;
  document: SpecObject | null;
  issue?: SpecIssue;
}

export const detectSpecFormat = (text: string): SpecFormat => (/^\s*[{[]/.test(text) ? 'json' : 'yaml');

// JSON_SCHEMA: sem ele uma data sem aspas (`2024-09-13T10:25:43`) viraria um objeto Date.
const loadYaml = (text: string): unknown => yaml.load(text, { schema: yaml.JSON_SCHEMA });

function positionFromOffset(text: string, offset: number): { line: number; column: number } {
  const before = text.slice(0, offset).split('\n');
  return { line: before.length, column: before[before.length - 1].length + 1 };
}

function jsonIssue(text: string, error: unknown): SpecIssue {
  const message = error instanceof Error ? error.message : String(error);
  const offset = /position (\d+)/.exec(message);
  const position = offset ? positionFromOffset(text, Number(offset[1])) : {};
  return { severity: 'error', message: `JSON inválido: ${message}`, ...position };
}

function yamlIssue(error: unknown): SpecIssue {
  const e = error as { reason?: string; message?: string; mark?: { line: number; column: number } };
  return {
    severity: 'error',
    message: `YAML inválido: ${e.reason || e.message || String(error)}`,
    ...(e.mark ? { line: e.mark.line + 1, column: e.mark.column + 1 } : {})
  };
}

export function parseSpecText(text: string): ParsedSpecText {
  const format = detectSpecFormat(text);
  if (!text.trim()) return { format, document: null };
  let value: unknown;
  try {
    value = format === 'json' ? JSON.parse(text) : loadYaml(text);
  } catch (error) {
    return { format, document: null, issue: format === 'json' ? jsonIssue(text, error) : yamlIssue(error) };
  }
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    return {
      format,
      document: null,
      issue: { severity: 'error', message: 'O documento precisa ser um objeto com "swagger" ou "openapi".' }
    };
  }
  return { format, document: value as SpecObject };
}

/** Reescreve o texto no formato pedido. Lança se o texto atual não puder ser lido. */
export function convertSpecText(text: string, target: SpecFormat): string {
  const parsed = parseSpecText(text);
  if (!parsed.document) throw new Error(parsed.issue?.message || 'Não há documento para converter.');
  if (target === 'json') return `${JSON.stringify(parsed.document, null, 2)}\n`;
  return yaml.dump(parsed.document, { schema: yaml.JSON_SCHEMA, lineWidth: -1, noRefs: true });
}
