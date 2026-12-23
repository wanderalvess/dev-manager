// Filtros e ordenação da biblioteca de cenários do TestComplete.
import type { TestCompleteLibraryEntry, TestCompleteScenarioRef } from '../../../shared/testCompleteProjectTypes';
import { searchScenarios } from './testCompleteStepView';
import type { ScenarioRow } from './testCompleteStepView';

/** Resumo por linha da lista (`ScenarioRow.key`); falta a linha cujo projeto ainda está sendo lido. */
export type ScenarioLibrary = ReadonlyMap<string, TestCompleteLibraryEntry>;

export interface LibraryFilters {
  query: string;
  routine: string;
  projectId: string;
  /** Pasta do plano; inclui as que estão dentro dela. */
  folder: string;
  changesData: boolean;
  enabledOnly: boolean;
}

export const EMPTY_LIBRARY_FILTERS: LibraryFilters = { query: '', routine: '', projectId: '', folder: '', changesData: false, enabledOnly: false };

export type SortColumn = 'name' | 'routine' | 'steps';
/** null = a ordem do plano de testes. */
export type LibrarySort = { column: SortColumn; descending: boolean } | null;

export const rowKey = ({ projectId, scenarioId }: TestCompleteScenarioRef): string => `${projectId}\n${scenarioId}`;

export function refOfKey(key: string): TestCompleteScenarioRef {
  const cut = key.indexOf('\n');
  return { projectId: key.slice(0, cut), scenarioId: key.slice(cut + 1) };
}

const FOLDER_SEPARATOR = ' › ';
const folderOf = (row: ScenarioRow): string => row.scenario.folders.join(FOLDER_SEPARATOR);
const compare = (a: string, b: string): number => a.localeCompare(b, 'pt-BR', { numeric: true });

export function filterRows(rows: readonly ScenarioRow[], library: ScenarioLibrary, filters: LibraryFilters): ScenarioRow[] {
  const found = searchScenarios(rows, filters.query, (row) => {
    const entry = library.get(row.key);
    return entry ? [...entry.tables, ...entry.workbooks].join(' ') : '';
  });
  return found.filter(
    (row) =>
      (!filters.routine || row.routine === filters.routine) &&
      (!filters.projectId || row.projectId === filters.projectId) &&
      (!filters.folder || `${folderOf(row)}${FOLDER_SEPARATOR}`.startsWith(`${filters.folder}${FOLDER_SEPARATOR}`)) &&
      (!filters.enabledOnly || row.scenario.enabled) &&
      (!filters.changesData || library.get(row.key)?.changesData === true)
  );
}

export function sortRows(rows: readonly ScenarioRow[], library: ScenarioLibrary, sort: LibrarySort): ScenarioRow[] {
  if (!sort) return [...rows];
  const by: Record<SortColumn, (a: ScenarioRow, b: ScenarioRow) => number> = {
    name: (a, b) => compare(a.scenario.name, b.scenario.name),
    routine: (a, b) => compare(`${a.routine} ${a.project}`, `${b.routine} ${b.project}`),
    steps: (a, b) => (library.get(a.key)?.steps ?? -1) - (library.get(b.key)?.steps ?? -1)
  };
  const direction = sort.descending ? -1 : 1;
  return [...rows].sort((a, b) => direction * by[sort.column](a, b));
}

export interface FilterOptions {
  routines: string[];
  projects: { id: string; label: string }[];
  folders: string[];
}

export function filterOptions(rows: readonly ScenarioRow[]): FilterOptions {
  const projects = new Map(rows.map((row) => [row.projectId, `${row.routine} · ${row.project}`]));
  const folders = rows.flatMap((row) => row.scenario.folders.map((_, i) => row.scenario.folders.slice(0, i + 1).join(FOLDER_SEPARATOR)));
  return {
    routines: [...new Set(rows.map((row) => row.routine))].sort(compare),
    projects: [...projects].map(([id, label]) => ({ id, label })),
    folders: [...new Set(folders)].sort(compare)
  };
}
