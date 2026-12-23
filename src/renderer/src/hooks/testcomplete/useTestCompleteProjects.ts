import { useCallback, useEffect, useRef, useState } from 'react';
import type { TestCompleteProjectListing } from '../../../../shared/testCompleteProjectTypes';
import { EMPTY_TESTCOMPLETE_SETTINGS, readTestCompleteSettings } from '../../../../shared/testCompleteSettings';
import type { TestCompleteSettings } from '../../../../shared/testCompleteSettings';
import { showToast } from '../../components/ToastHost';
import { errorText } from '../../utils/issueRunView';

type Change = (current: TestCompleteSettings) => TestCompleteSettings;

/** Pastas, nomes e valores salvos, e os cenários de cada pasta. `active`: a aba que precisa deles está aberta. */
export function useTestCompleteProjects(active: boolean) {
  const [settings, setSettings] = useState<TestCompleteSettings>(EMPTY_TESTCOMPLETE_SETTINGS);
  const [listings, setListings] = useState<TestCompleteProjectListing[] | null>(null);
  const [loading, setLoading] = useState(false);
  const current = useRef(settings);
  const saving = useRef<Promise<unknown>>(Promise.resolve());
  const request = useRef(0);

  const list = useCallback(async () => {
    const mine = ++request.current;
    setLoading(true);
    try {
      await saving.current;
      const found = await window.electronAPI.testCompleteListScenarios();
      if (mine === request.current) setListings(found);
    } catch (err) {
      showToast(`Não foi possível ler os projetos. ${errorText(err)}`, 'error');
    } finally {
      if (mine === request.current) setLoading(false);
    }
  }, []);

  // A cada volta para a aba: um `git pull` ou uma importação das configurações já aparece.
  useEffect(() => {
    if (!active) return;
    void (async () => {
      try {
        await saving.current;
        current.current = readTestCompleteSettings((await window.electronAPI.getSettings()).testComplete);
        setSettings(current.current);
      } catch (err) {
        showToast(`Não foi possível ler as configurações. ${errorText(err)}`, 'error');
      }
      await list();
    })();
  }, [active, list]);

  /** Grava só o campo do TestComplete, uma mudança por vez para nenhuma sobrescrever a outra. */
  const update = useCallback(
    (change: Change) => {
      const before = current.current;
      current.current = change(before);
      setSettings(current.current);
      const next = current.current;
      saving.current = saving.current
        .then(() => window.electronAPI.saveSettings({ testComplete: next }))
        .catch((err) => showToast(`Não foi possível salvar. ${errorText(err)}`, 'error'));
      if (next.projects !== before.projects) void list();
    },
    [list]
  );

  const addProject = (routine: string, folder: string) =>
    update((s) => ({ ...s, projects: [...s.projects, { id: crypto.randomUUID(), routine: routine.trim(), folder: folder.trim() }] }));
  const removeProject = (id: string) => update((s) => ({ ...s, projects: s.projects.filter((p) => p.id !== id) }));
  /** Nome vazio volta ao sugerido. */
  const setFieldName = (target: string, name: string) =>
    update((s) => {
      const fieldNames = { ...s.fieldNames };
      if (name.trim()) fieldNames[target.toLowerCase()] = name.trim();
      else delete fieldNames[target.toLowerCase()];
      return { ...s, fieldNames };
    });
  const saveValues = (values: Record<string, string>) => update((s) => ({ ...s, values: { ...s.values, ...values } }));

  return { settings, listings, loading, reload: list, addProject, removeProject, setFieldName, saveValues };
}
