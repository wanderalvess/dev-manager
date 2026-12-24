import { useCallback, useRef, useState } from 'react';
import type {
  AppSettings,
  ConfluenceSourceConfig,
  DocFolderConfig,
  DocSyncTargetConfig,
  JiraSourceConfig,
  LlmProviderConfig
} from '../../../../shared/types';
import { showToast } from '../../components/ToastHost';
import { requestConfirm } from '../../components/ui/confirmService';
import { getFolderDisplayTitle } from '../../utils/docSettingsUtils';
import { deriveDocFolderLabel, upsertById } from '../../utils/docsFileMeta';
import { ipcErrorText } from '../../utils/ipcErrorText';

/** Pergunta antes de tirar um Confluence ou Jira da lista. */
const confirmRemoveSource = (kind: 'Confluence' | 'Jira', name: string): Promise<boolean> =>
  requestConfirm({
    title: `Remover ${name}?`,
    message: `Os documentos deste ${kind} somem da busca na próxima atualização. Se ele tem um token próprio salvo, o token é apagado junto. Nada muda no ${kind}.`,
    confirmLabel: 'Remover',
    tone: 'danger'
  });

/** Configurações persistidas da página de documentação (pastas, fontes, destinos e LLM). */
export function useDocsSettings() {
  const [docFolders, setDocFolders] = useState<DocFolderConfig[]>([]);
  const [indexProjectsDocs, setIndexProjectsDocs] = useState<boolean>(false);
  const [autoReindexOnChange, setAutoReindexOnChange] = useState<boolean>(false);
  const [isAddingFolder, setIsAddingFolder] = useState<boolean>(false);
  const [syncTargets, setSyncTargets] = useState<DocSyncTargetConfig[]>([]);
  const [confluenceSources, setConfluenceSources] = useState<ConfluenceSourceConfig[]>([]);
  const [jiraSources, setJiraSources] = useState<JiraSourceConfig[]>([]);
  const [llmProviders, setLlmProviders] = useState<LlmProviderConfig[]>([]);
  const [activeLlmProviderId, setActiveLlmProviderId] = useState<string | undefined>(undefined);
  // A lista de fontes mudou e os documentos ainda são os da lista antiga.
  const [sourcesChanged, setSourcesChanged] = useState<boolean>(false);
  const sourcesChangedRef = useRef(false);

  const markSourcesChanged = () => {
    sourcesChangedRef.current = true;
    setSourcesChanged(true);
  };

  /** Lê e limpa o aviso de fontes alteradas; quem chama atualiza os documentos em seguida. */
  const takeSourcesChanged = (): boolean => {
    const changed = sourcesChangedRef.current;
    sourcesChangedRef.current = false;
    setSourcesChanged(false);
    return changed;
  };

  const loadDocSettings = useCallback(async () => {
    if (window.electronAPI) {
      const settings = await window.electronAPI.getSettings();
      setDocFolders(settings.docFolders || []);
      setIndexProjectsDocs(Boolean(settings.indexProjectsDocs));
      setAutoReindexOnChange(Boolean(settings.autoReindexOnChange));
      setSyncTargets(settings.docSyncTargets || []);
      setConfluenceSources(settings.confluenceSources || []);
      setJiraSources(settings.jiraSources || []);
      setLlmProviders(settings.llmProviders || []);
      setActiveLlmProviderId(settings.activeLlmProviderId);
    }
  }, []);

  /** Salva e devolve se deu certo; a tela só muda depois de salvo. */
  const save = async (patch: Partial<AppSettings>): Promise<boolean> => {
    try {
      await window.electronAPI?.saveSettings(patch);
      return true;
    } catch (err) {
      showToast(`Não foi possível salvar: ${ipcErrorText(err)}`, 'error');
      return false;
    }
  };

  const saveSources = async (patch: Partial<AppSettings>): Promise<boolean> => {
    if (!(await save(patch))) return false;
    markSourcesChanged();
    return true;
  };

  const saveConfluence = async (updated: ConfluenceSourceConfig[]): Promise<boolean> => {
    if (!(await saveSources({ confluenceSources: updated }))) return false;
    setConfluenceSources(updated);
    return true;
  };

  const saveJira = async (updated: JiraSourceConfig[]): Promise<boolean> => {
    if (!(await saveSources({ jiraSources: updated }))) return false;
    setJiraSources(updated);
    return true;
  };

  const handleToggleIndexProjects = async (checked: boolean) => {
    if (await saveSources({ indexProjectsDocs: checked })) setIndexProjectsDocs(checked);
  };

  const handleToggleAutoReindex = async (checked: boolean) => {
    if (await save({ autoReindexOnChange: checked })) setAutoReindexOnChange(checked);
  };

  /** Devolve `true` quando uma pasta nova entrou. */
  const handleAddFolder = async (): Promise<boolean> => {
    if (!window.electronAPI?.selectDirectory) return false;
    const selected = await window.electronAPI.selectDirectory();
    if (!selected) return false;
    if (docFolders.some((f) => f.path === selected)) {
      showToast('Esta pasta já está na lista.', 'info');
      return false;
    }
    setIsAddingFolder(true);
    try {
      const updated = [...docFolders, { path: selected, label: deriveDocFolderLabel(selected) }];
      if (!(await saveSources({ docFolders: updated }))) return false;
      setDocFolders(updated);
      return true;
    } finally {
      setIsAddingFolder(false);
    }
  };

  const handleRemoveFolder = async (path: string) => {
    const folder = docFolders.find((f) => f.path === path);
    if (!folder) return;
    const confirmed = await requestConfirm({
      title: `Remover ${getFolderDisplayTitle(folder)}?`,
      message: 'Os documentos desta pasta somem da busca na próxima atualização. Os arquivos continuam no disco.',
      confirmLabel: 'Remover',
      tone: 'danger'
    });
    if (!confirmed) return;
    const updated = docFolders.filter((f) => f.path !== path);
    if (await saveSources({ docFolders: updated })) setDocFolders(updated);
  };

  const handleSaveConfluenceSource = (source: ConfluenceSourceConfig) => saveConfluence(upsertById(confluenceSources, source));

  const handleDeleteConfluenceSource = async (id: string) => {
    const source = confluenceSources.find((s) => s.id === id);
    if (!source || !(await confirmRemoveSource('Confluence', source.name))) return;
    await saveConfluence(confluenceSources.filter((s) => s.id !== id));
  };

  const handleToggleConfluenceEnabled = async (source: ConfluenceSourceConfig, enabled: boolean) => {
    await saveConfluence(confluenceSources.map((s) => (s.id === source.id ? { ...s, enabled } : s)));
  };

  const handleTestConfluenceConnection = async (source: ConfluenceSourceConfig) => {
    const tester = window.electronAPI?.testConfluenceConnection;
    if (!tester) {
      return { success: false, message: 'API não disponível.' };
    }
    return await tester(source);
  };

  const handleSaveJiraSource = (source: JiraSourceConfig) => saveJira(upsertById(jiraSources, source));

  const handleDeleteJiraSource = async (id: string) => {
    const source = jiraSources.find((s) => s.id === id);
    if (!source || !(await confirmRemoveSource('Jira', source.name))) return;
    await saveJira(jiraSources.filter((s) => s.id !== id));
  };

  const handleToggleJiraEnabled = async (source: JiraSourceConfig, enabled: boolean) => {
    await saveJira(jiraSources.map((s) => (s.id === source.id ? { ...s, enabled } : s)));
  };

  const handleTestJiraConnection = async (source: JiraSourceConfig) => {
    const tester = window.electronAPI?.testJiraConnection;
    if (!tester) {
      return { success: false, message: 'API não disponível.' };
    }
    return await tester(source);
  };

  return {
    docFolders,
    indexProjectsDocs,
    autoReindexOnChange,
    isAddingFolder,
    syncTargets,
    setSyncTargets,
    confluenceSources,
    jiraSources,
    llmProviders,
    activeLlmProviderId,
    sourcesChanged,
    markSourcesChanged,
    takeSourcesChanged,
    loadDocSettings,
    handleToggleIndexProjects,
    handleToggleAutoReindex,
    handleAddFolder,
    handleRemoveFolder,
    handleSaveConfluenceSource,
    handleDeleteConfluenceSource,
    handleToggleConfluenceEnabled,
    handleTestConfluenceConnection,
    handleSaveJiraSource,
    handleDeleteJiraSource,
    handleToggleJiraEnabled,
    handleTestJiraConnection
  };
}
