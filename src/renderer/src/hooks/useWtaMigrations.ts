import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { WtaMigration } from '../../../shared/types';
import { isMigrationPending } from '../../../shared/routineDependencies';

export const canUpdateMigration = (m: WtaMigration) => isMigrationPending(m) && m.updatable;

/** Lista paginada dos objetos de banco do WTA e os escolhidos para atualizar (a escolha sobrevive a novas buscas). */
export function useWtaMigrations(open: boolean) {
  const [query, setQuery] = useState('');
  const [items, setItems] = useState<WtaMigration[]>([]);
  const [page, setPage] = useState(0);
  const [hasMore, setHasMore] = useState(false);
  const [onlyPending, setOnlyPending] = useState(true);
  const [selected, setSelected] = useState<Map<string, WtaMigration>>(new Map());
  const [loading, setLoading] = useState(false);
  const [updating, setUpdating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);
  // Busca que está na tela: "Carregar mais" continua nela, mesmo que o campo já tenha outro texto
  const activeQuery = useRef('');
  // Resposta atrasada de uma busca anterior é descartada
  const seq = useRef(0);

  const load = useCallback(async (text: string, nextPage: number) => {
    const current = ++seq.current;
    setLoading(true);
    setError(null);
    try {
      const res = await window.electronAPI.searchWtaMigrations(text, nextPage);
      if (current !== seq.current) return;
      if (!res.success) {
        setError(res.message || 'Falha ao consultar o WTA.');
        return;
      }
      activeQuery.current = text;
      setPage(res.page);
      setHasMore(res.hasMore);
      setItems((prev) => {
        if (nextPage === 0) return res.items;
        const known = new Set(prev.map((m) => m.nome));
        return [...prev, ...res.items.filter((m) => !known.has(m.nome))];
      });
    } catch (err) {
      if (current === seq.current) setError(`Não foi possível consultar o WTA: ${(err as Error)?.message || 'erro desconhecido'}.`);
    } finally {
      if (current === seq.current) setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!open) return;
    setQuery('');
    setItems([]);
    setHasMore(false);
    setSelected(new Map());
    setFeedback(null);
    void load('', 0);
  }, [open, load]);

  const visible = useMemo(() => (onlyPending ? items.filter(isMigrationPending) : items), [items, onlyPending]);

  const toggle = (m: WtaMigration) =>
    setSelected((prev) => {
      const next = new Map(prev);
      if (!next.delete(m.nome)) next.set(m.nome, m);
      return next;
    });

  const setAllVisible = (checked: boolean) =>
    setSelected((prev) => {
      const next = new Map(prev);
      for (const m of visible.filter(canUpdateMigration)) {
        if (checked) next.set(m.nome, m);
        else next.delete(m.nome);
      }
      return next;
    });

  const update = async (names: string[]) => {
    setUpdating(true);
    setFeedback(null);
    try {
      const res = await window.electronAPI.updateWtaMigrations(names);
      const failures = res.failed.map((f) => `${f.nome}: ${f.error}`).join('; ');
      setFeedback({ ok: res.success, text: failures ? `${res.message} ${failures}` : res.message });
      const fresh = new Map(res.items.map((m) => [m.nome, m]));
      setItems((prev) => prev.map((m) => fresh.get(m.nome) ?? m));
      // Dos pedidos, só o que falhou continua marcado, para tentar de novo
      const failedNames = new Set(res.failed.map((f) => f.nome));
      const asked = new Set(names);
      if (res.updated.length || res.items.length) setSelected((prev) => new Map([...prev].filter(([nome]) => !asked.has(nome) || failedNames.has(nome))));
    } catch (err) {
      setFeedback({ ok: false, text: `Não foi possível atualizar: ${(err as Error)?.message || 'erro desconhecido'}.` });
    } finally {
      setUpdating(false);
    }
  };

  return {
    query,
    setQuery,
    search: () => load(query, 0),
    reload: () => load(activeQuery.current, 0),
    loadMore: () => load(activeQuery.current, page + 1),
    items,
    visible,
    hasMore,
    onlyPending,
    setOnlyPending,
    selected,
    toggle,
    setAllVisible,
    clearSelection: () => setSelected(new Map()),
    loading,
    updating,
    error,
    feedback,
    update
  };
}
