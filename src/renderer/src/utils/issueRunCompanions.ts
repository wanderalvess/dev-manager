// Funções puras do "instalar junto": outras rotinas que a issue cita, além da que está sendo testada (decisão 0011).
import type { JiraVersionMention, RoutineItem } from '../../../shared/types';
import { compareInstalled, findInstalledRoutine, SOURCE_LABEL, type InstalledState } from './issueRunVersion';

export interface Companion {
  /** Rotina + versão: trocar o ciclo testado muda a versão e, com ela, o item. */
  key: string;
  routine: string;
  version: string;
  /** De onde veio, para a pessoa conferir (issue e tipo de texto). */
  origin: string;
}

export type CompanionStatus = { state: 'running' | 'done' } | { state: 'error'; message: string };

const cycleOf = (version: string) => version.split('.')[0];
const time = (m: JiraVersionMention) => (m.created ? Date.parse(m.created) || 0 : 0);

/**
 * Outras rotinas citadas, cada uma na versão mais recente do mesmo ciclo da testada (misturar 39 com 40 quebra o
 * ambiente). Sem versão nesse ciclo a rotina não entra: não há o que instalar com segurança.
 */
export function suggestCompanions(mentions: JiraVersionMention[], routine: string | undefined, version: string | null): Companion[] {
  if (!routine || !version) return [];
  const newest = new Map<string, JiraVersionMention>();
  for (const m of mentions) {
    if (!m.routine || m.routine === routine || cycleOf(m.version) !== cycleOf(version)) continue;
    const previous = newest.get(m.routine);
    if (!previous || time(m) > time(previous)) newest.set(m.routine, m);
  }
  return Array.from(newest.values(), (m) => ({
    key: `${m.routine}|${m.version}`,
    routine: m.routine as string,
    version: m.version,
    origin: `${m.issueKey} · ${SOURCE_LABEL[m.source]}`
  })).sort((a, b) => Number(a.routine) - Number(b.routine));
}

export function installedInfo(routines: RoutineItem[], item: Pick<Companion, 'routine' | 'version'>): { version?: string; state: InstalledState } {
  const version = findInstalledRoutine(routines, item.routine)?.fileVersion;
  return { version, state: compareInstalled(version, item.version) };
}

/** Uma linha por rotina na confirmação: o que entra e o que será substituído. */
export function planLines(items: Pick<Companion, 'routine' | 'version'>[], routines: RoutineItem[]): string[] {
  return items.map((item) => {
    const present = findInstalledRoutine(routines, item.routine);
    const replaced = !present ? 'não instalada hoje' : present.fileVersion ? `substitui a ${present.fileVersion}` : 'substitui a atual';
    return `Rotina ${item.routine}: ${item.version} (${replaced})`;
  });
}
