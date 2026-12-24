import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { Routine801Feature } from '../../../../shared/types';
import type { Routine801InstalledResult } from '../../../../shared/routine801Plan';
import {
  currentServices,
  filterRoutine801Services,
  groupRoutine801,
  suggestVersion,
  type Routine801List,
  type Routine801Service
} from '../../../../shared/routine801Services';
import { ipcErrorText } from '../../utils/ipcErrorText';
import { useRoutine801Catalog } from './useRoutine801Catalog';

/** Listas da 801 (para atualizar, em dia, disponíveis), a versão escolhida de cada serviço e os marcados. */
export function useRoutine801Services(open: boolean, target?: { serverUrl: string; search: string }) {
  const catalog = useRoutine801Catalog(target?.serverUrl);
  const { updatesCatalog, installsCatalog, activeUrl } = catalog;
  const [list, setListState] = useState<Routine801List>(target ? 'available' : 'updates');
  const [search, setSearch] = useState(target?.search ?? '');
  const [onlyReleased, setOnlyReleased] = useState(false);
  const [picked, setPicked] = useState<Record<string, string>>({});
  const [marked, setMarked] = useState<Set<string>>(new Set());
  const [selectedName, setSelectedName] = useState<string | null>(null);
  const [installed, setInstalled] = useState<Routine801InstalledResult | null>(null);
  const [loadingInstalled, setLoadingInstalled] = useState(false);
  const [reloads, setReloads] = useState(0);
  const seq = useRef(0);

  const updates = useMemo(() => groupRoutine801(updatesCatalog, 'updates'), [updatesCatalog]);
  const available = useMemo(() => groupRoutine801(installsCatalog, 'installs'), [installsCatalog]);
  const current = useMemo(() => currentServices(installed?.installed ?? [], updates), [installed, updates]);

  const loadInstalled = useCallback(async (url: string) => {
    const mine = ++seq.current;
    setLoadingInstalled(true);
    try {
      const res = await window.electronAPI.routine801GetInstalled(url);
      if (mine === seq.current) setInstalled(res);
    } catch (err) {
      if (mine === seq.current) setInstalled({ installed: null, reason: `Não deu para consultar o Karaf: ${ipcErrorText(err)}.` });
    } finally {
      if (mine === seq.current) setLoadingInstalled(false);
    }
  }, []);

  // Outro WTA: o que estava marcado, a versão escolhida e os instalados eram do anterior
  useEffect(() => {
    seq.current++;
    setInstalled(null);
    setLoadingInstalled(false);
    setMarked(new Set());
    setPicked({});
  }, [activeUrl]);

  // Perguntar ao console do Karaf leva alguns segundos: só quando a lista "Em dia" é aberta
  useEffect(() => {
    if (open && list === 'current') void loadInstalled(activeUrl);
  }, [open, list, activeUrl, reloads, loadInstalled]);

  const lists: Record<Routine801List, Routine801Service[]> = { updates, current, available };
  const visible = filterRoutine801Services(lists[list], search, onlyReleased && list !== 'current');
  // A busca não achou aqui, mas o serviço pode estar na outra lista (já instalado ou ainda não)
  const elsewhere = visible.length === 0 && search.trim() ? (['updates', 'available'] as const).find((id) => id !== list && filterRoutine801Services(lists[id], search, onlyReleased).length > 0) : undefined;
  const selected = visible.find((s) => s.nome === selectedName) ?? visible[0];

  const versionOf = (s: Routine801Service): Routine801Feature | undefined => s.versoes.find((v) => v.versao === picked[s.nome]) ?? suggestVersion(s);
  const chosen = lists[list].filter((s) => marked.has(s.nome)).map(versionOf).filter((v): v is Routine801Feature => !!v);

  const setList = (next: Routine801List) => {
    setListState(next);
    setMarked(new Set());
    setSelectedName(null);
  };

  const refresh = async () => {
    setMarked(new Set());
    setReloads((n) => n + 1);
    await catalog.syncAddress(true);
  };

  const toggle = (nome: string) =>
    setMarked((prev) => {
      const next = new Set(prev);
      if (!next.delete(nome)) next.add(nome);
      return next;
    });

  return {
    catalog,
    list,
    setList,
    search,
    setSearch,
    onlyReleased,
    setOnlyReleased,
    counts: { updates: updates.length, available: available.length, current: installed?.installed ? current.length : undefined },
    visible,
    elsewhere,
    selected,
    select: setSelectedName,
    versionOf,
    pickVersion: (nome: string, versao: string) => setPicked((prev) => ({ ...prev, [nome]: versao })),
    marked,
    toggle,
    clearMarked: () => setMarked(new Set()),
    chosen,
    installed,
    loadingInstalled,
    refresh
  };
}

export type Routine801ServicesState = ReturnType<typeof useRoutine801Services>;
