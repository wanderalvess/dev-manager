import path from 'path';
import type { TestCompleteConnection } from '../../../../shared/testCompleteProjectTypes';
import { scanXmlTags } from './xmlTags';

/** Os scripts são gravados em UTF-8 ou na codificação antiga do Windows, às vezes no mesmo projeto. */
export function decodeProjectText(content: Buffer): string {
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(content);
  } catch {
    return new TextDecoder('windows-1252').decode(content);
  }
}

export interface ScriptUnitFile {
  /** Identificador da unidade, em maiúsculas: é por ele que o plano de testes a cita. */
  key: string;
  /** Caminho a partir da pasta `Script`. */
  file: string;
}

/** Unidades de script de `Script\Script.tcScript`. */
export function readScriptUnits(xml: string): ScriptUnitFile[] {
  const units: ScriptUnitFile[] = [];
  const parents: (string | null)[] = [];
  for (const { name, kind, attributes } of scanXmlTags(xml)) {
    if (name === 'data') {
      const file = attributes.get('path') ?? '';
      const key = parents[parents.length - 1];
      if (kind !== 'close' && key && /\.sd$/i.test(file)) units.push({ key, file });
    } else if (kind === 'close') {
      if (name === 'child') parents.pop();
    } else if (name === 'child' && kind === 'open') parents.push(attributes.get('key')?.toUpperCase() ?? null);
  }
  return units;
}

export interface TestPlanItem {
  name: string;
  enabled: boolean;
  /** Pastas do plano de testes, sem a primeira, que é o próprio plano. */
  folders: string[];
  unitKey: string;
  procedure: string;
}

/** Itens do plano de testes (`.mds`) que chamam um procedimento. */
export function readTestPlan(xml: string): TestPlanItem[] {
  const items: TestPlanItem[] = [];
  const parents: { name: string; enabled: boolean; isScenario: boolean }[] = [];
  for (const { name: tag, kind, attributes } of scanXmlTags(xml)) {
    if (tag !== 'testItem') continue;
    if (kind === 'close') {
      parents.pop();
      continue;
    }
    const parent = parents[parents.length - 1];
    const name = attributes.get('name') ?? '';
    const enabled = (parent?.enabled ?? true) && attributes.get('enabled')?.toLowerCase() === 'true';
    const moniker = /^(\{[^}]*\})([\w\u00c0-\u024f]+)$/.exec(attributes.get('testMoniker') ?? '');
    const isScenario = moniker !== null && attributes.get('group')?.toLowerCase() !== 'true';
    if (isScenario && !parents.some((p) => p.isScenario)) {
      items.push({ name, enabled, folders: parents.slice(1).map((p) => p.name), unitKey: moniker[1].toUpperCase(), procedure: moniker[2] });
    }
    if (kind === 'open') parents.push({ name, enabled, isScenario });
  }
  return items;
}

/** Endereço sem o que possa vir colado nele: `usuario/senha@base` ou `base;PWD=senha`. */
const withoutCredentials = (value: string): string => value.split(';')[0].replace(/^[^/\\:@]+\/[^@]*@/, '').trim();

/**
 * Conexões de `BD\BD.ini`. Só o endereço e o usuário saem daqui: a senha é descartada na leitura e não chega à tela, ao
 * que é exportado, ao que é gravado nem aos registros.
 */
export function readConnections(ini: string): TestCompleteConnection[] {
  const connections: TestCompleteConnection[] = [];
  let current: TestCompleteConnection | null = null;
  for (const line of ini.split(/\r?\n/)) {
    const section = /^\s*\[([^\]]+)\]\s*$/.exec(line);
    if (section) {
      current = { name: section[1].trim(), database: '', user: '' };
      connections.push(current);
      continue;
    }
    const equals = line.indexOf('=');
    if (!current || equals < 0) continue;
    const key = line.slice(0, equals).trim().toLowerCase();
    const value = line.slice(equals + 1);
    if (key === 'dsn' || (key === 'dtsrcdb' && !current.database)) current.database = withoutCredentials(value);
    if (key === 'uid' || (key === 'usrdb' && !current.user)) current.user = value.split(/[/;]/)[0].trim();
  }
  return connections;
}

/** Lugares em que o TestComplete procura uma planilha citada no script, na ordem. */
export function workbookCandidates(projectDir: string, workbook: string): string[] {
  const relative = workbook.replace(/[\\/]+/g, path.sep);
  return [path.resolve(projectDir, relative), path.resolve(projectDir, 'DDT', relative), path.join(projectDir, 'DDT', path.basename(relative))];
}
