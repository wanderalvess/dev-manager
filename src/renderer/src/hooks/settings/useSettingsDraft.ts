import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { AppSettings } from '../../../../shared/types';
import { createInitialSettings, normalizeLoadedSettings } from '../../utils/settingsDefaults';
import { countChangedSettingsKeys, mergeFromDisk, pickChangedSettings } from '../../utils/settingsDiff';
import { dropUnnamedRows } from '../../utils/settingsListEditors';

export type SettingsLoadStatus = 'loading' | 'ready' | 'error';

interface SettingsDraftOptions {
  onSettingsSaved?: () => void;
  /** A tela está à vista: ao voltar para ela, relê o que outras telas gravaram. */
  isActive: boolean;
  /** Muda sempre que alguém grava configurações no app. */
  settingsVersion: number;
}

const errorText = (err: unknown): string => (err instanceof Error ? err.message : String(err));

/**
 * Rascunho editável das configurações: carrega do disco, sabe o que mudou desde o último carregamento e grava só essas
 * chaves, porque outras telas também gravam configurações. `loadedSettings` muda a cada (re)carga, para quem precisa
 * reagir a ela (validar caminhos, remontar o editor de launchers).
 */
export function useSettingsDraft({ onSettingsSaved, isActive, settingsVersion }: SettingsDraftOptions) {
  const [settings, setSettings] = useState<AppSettings>(createInitialSettings);
  const [savedSettings, setSavedSettings] = useState<AppSettings | null>(null);
  const [loadedSettings, setLoadedSettings] = useState<AppSettings | null>(null);
  const [status, setStatus] = useState<SettingsLoadStatus>('loading');
  const [loadError, setLoadError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [savedSuccess, setSavedSuccess] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  const settingsRef = useRef(settings);
  const savedRef = useRef<AppSettings | null>(null);
  /** Sobe a cada gravação ou carga: uma leitura que começou antes dela já está velha e é descartada. */
  const generation = useRef(0);
  useEffect(() => {
    settingsRef.current = settings;
  }, [settings]);

  const changedCount = useMemo(
    () => (savedSettings ? countChangedSettingsKeys({ ...savedSettings }, { ...settings }) : 0),
    [savedSettings, settings]
  );
  const hasUnsavedChanges = changedCount > 0;

  const setSaved = useCallback((saved: AppSettings) => {
    generation.current++;
    savedRef.current = saved;
    setSavedSettings(saved);
  }, []);

  /** Volta o rascunho ao último estado salvo, sem ir ao disco. Devolve esse estado. */
  const discard = useCallback((): AppSettings | null => {
    if (savedRef.current) setSettings(savedRef.current);
    setSaveError(null);
    return savedRef.current;
  }, []);

  /** Relê do disco (já sanitizado pelo main) e descarta o rascunho. */
  const reload = useCallback(async (): Promise<AppSettings | null> => {
    setStatus((prev) => (prev === 'error' ? 'loading' : prev));
    setLoadError(null);
    try {
      if (!window.electronAPI) throw new Error('O app não respondeu.');
      const loaded = normalizeLoadedSettings(await window.electronAPI.getSettings());
      setSaved(loaded);
      setSettings(loaded);
      setLoadedSettings(loaded);
      setStatus('ready');
      return loaded;
    } catch (err) {
      setLoadError(errorText(err));
      setStatus('error');
      return null;
    }
  }, [setSaved]);

  /** Traz o que outras telas gravaram, sem tocar no que está em edição aqui. */
  const refresh = useCallback(async () => {
    const base = savedRef.current;
    if (!base) {
      await reload();
      return;
    }
    const startedAt = generation.current;
    try {
      const fresh = normalizeLoadedSettings(await window.electronAPI.getSettings());
      if (generation.current !== startedAt || countChangedSettingsKeys({ ...base }, { ...fresh }) === 0) return;
      setSaved(fresh);
      setSettings((prev) => mergeFromDisk(prev, base, fresh));
      setLoadedSettings(mergeFromDisk(settingsRef.current, base, fresh));
    } catch (err) {
      // O rascunho continua válido: salvar manda só o que foi editado aqui
      console.error('[Configurações] Falha ao reler:', err);
    }
  }, [reload, setSaved]);

  const firstRun = useRef(true);
  useEffect(() => {
    if (firstRun.current) {
      firstRun.current = false;
      void reload();
      return;
    }
    if (isActive) void refresh();
  }, [isActive, settingsVersion, reload, refresh]);

  useEffect(() => {
    const handler = (e: BeforeUnloadEvent) => {
      if (!hasUnsavedChanges) return;
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', handler);
    return () => window.removeEventListener('beforeunload', handler);
  }, [hasUnsavedChanges]);

  const handleSave = useCallback(async () => {
    const base = savedRef.current;
    if (!window.electronAPI || !base) return;
    setIsSaving(true);
    setSaveError(null);
    try {
      const patch = pickChangedSettings(base, dropUnnamedRows(settings, base));
      // As pastas e os nomes do TestComplete são gravados pela própria tela dele
      delete patch.testComplete;
      const saved = Object.keys(patch).length > 0 ? normalizeLoadedSettings(await window.electronAPI.saveSettings(patch)) : base;
      setSaved(saved);
      // O que foi editado enquanto salvava continua pendente; o resto segue o que ficou gravado
      setSettings((prev) => mergeFromDisk(prev, settings, saved));
      setSavedSuccess(true);
      window.setTimeout(() => setSavedSuccess(false), 2500);
      if (saved !== base) onSettingsSaved?.();
    } catch (err) {
      setSaveError(errorText(err));
    } finally {
      setIsSaving(false);
    }
  }, [settings, onSettingsSaved, setSaved]);

  /** Grava estas chaves agora, sem passar pela barra de salvar. O resto do rascunho continua pendente. */
  const saveNow = useCallback(
    async (patch: Partial<AppSettings>): Promise<AppSettings> => {
      const base = savedRef.current;
      if (!window.electronAPI || !base) throw new Error('As configurações ainda não foram carregadas.');
      const saved = normalizeLoadedSettings(await window.electronAPI.saveSettings(patch));
      const written = Object.fromEntries(Object.keys(patch).map((key) => [key, saved[key as keyof AppSettings]]));
      setSaved(saved);
      setSettings((prev) => ({ ...mergeFromDisk(prev, base, saved), ...written }));
      onSettingsSaved?.();
      return saved;
    },
    [onSettingsSaved, setSaved]
  );

  return {
    settings,
    setSettings,
    loadedSettings,
    status,
    loadError,
    changedCount,
    discard,
    isSaving,
    savedSuccess,
    saveError,
    handleSave,
    saveNow,
    reload
  };
}
