import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { DockerContainerInfo, DockerContainerStats } from '../../../../shared/types';
import {
  EMPTY_CRITERIA,
  countContainerList,
  filterContainerList,
  sortContainers,
  type ContainerListCriteria,
  type ContainerSortKey
} from '../../utils/containerListFilters';
import { containerCardParsePercent } from '../../utils/containerCardKind';

const STORAGE_KEY = 'containers.listView.v1';
export type ContainerListLayout = 'cards' | 'compact';
/** D2: sem preferência salva, a visão compacta vale a partir deste número de containers. */
export const COMPACT_FROM = 8;
const SORT_KEYS: ContainerSortKey[] = ['env', 'name', 'state', 'cpu', 'memory', 'recent'];

interface Persisted {
  criteria: Omit<ContainerListCriteria, 'text'>;
  sort: ContainerSortKey;
  layout?: ContainerListLayout;
  grouped?: boolean;
}

function readPersisted(): Persisted {
  const fallback: Persisted = { criteria: { status: 'all', kind: 'all', env: '' }, sort: 'env' };
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return fallback;
    const p = JSON.parse(raw) as Partial<Persisted>;
    return {
      criteria: { ...fallback.criteria, ...(p.criteria ?? {}) },
      sort: p.sort && SORT_KEYS.includes(p.sort) ? p.sort : 'env',
      layout: p.layout === 'cards' || p.layout === 'compact' ? p.layout : undefined,
      grouped: typeof p.grouped === 'boolean' ? p.grouped : undefined
    };
  } catch {
    return fallback;
  }
}

/** Filtros, ordenação e atalhos (`/` foca, `Esc` limpa) da lista de containers. Texto não é persistido. */
export function useContainerListView(
  containers: DockerContainerInfo[],
  containerStats: Record<string, DockerContainerStats>,
  isActive?: boolean
) {
  const [criteria, setCriteria] = useState<ContainerListCriteria>(() => ({ ...EMPTY_CRITERIA, ...readPersisted().criteria }));
  const [sort, setSort] = useState<ContainerSortKey>(() => readPersisted().sort);
  const [savedLayout, setLayout] = useState<ContainerListLayout | undefined>(() => readPersisted().layout);
  const [grouped, setGrouped] = useState<boolean>(() => readPersisted().grouped ?? false);
  const layout: ContainerListLayout = savedLayout ?? (containers.length >= COMPACT_FROM ? 'compact' : 'cards');
  const searchRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const rest = { status: criteria.status, kind: criteria.kind, env: criteria.env };
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify({ criteria: rest, sort, layout: savedLayout, grouped }));
    } catch {
      /* armazenamento indisponível: segue sem persistir */
    }
  }, [criteria, sort, savedLayout, grouped]);

  const update = useCallback(
    (patch: Partial<ContainerListCriteria>) => setCriteria((prev) => ({ ...prev, ...patch })),
    []
  );
  const clear = useCallback(() => setCriteria(EMPTY_CRITERIA), []);

  useEffect(() => {
    if (!isActive) return;
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const typing = !!target && (target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName));
      if (e.key === '/' && !typing && !e.ctrlKey && !e.altKey && !e.metaKey) {
        // Um modal aberto tem prioridade sobre a lista.
        if (document.querySelector('[role="dialog"]')) return;
        e.preventDefault();
        searchRef.current?.focus();
      } else if (e.key === 'Escape' && target === searchRef.current) {
        update({ text: '' });
        searchRef.current?.blur();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isActive, update]);

  const counts = useMemo(() => countContainerList(containers), [containers]);

  const visible = useMemo(() => {
    const usage = (c: DockerContainerInfo) => {
      const name = c.names.replace(/^\//, '');
      const s = containerStats[c.id] || containerStats[name];
      return s ? { cpu: containerCardParsePercent(s.cpu), memory: containerCardParsePercent(s.memPerc) } : undefined;
    };
    return sortContainers(filterContainerList(containers, criteria), sort, usage);
  }, [containers, containerStats, criteria, sort]);

  return { criteria, update, clear, sort, setSort, counts, visible, searchRef, layout, setLayout, grouped, setGrouped };
}

export type ContainerListViewState = ReturnType<typeof useContainerListView>;
