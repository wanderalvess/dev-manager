import { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import {
  HttpCollection,
  HttpRequestItem,
  HttpEnvironment,
  HttpResponseData,
  PostmanImportResult
} from '../../../../shared/types';
import { api } from '../../services/apiBridge';
import { showToast } from '../../components/ToastHost';
import { requestConfirm } from '../../components/ui/confirmService';
import { environmentToVariableMap } from '../../utils/httpVariablePreview';
import { afterSave, hasUnsavedEdits, newHttpId, requestFromHistory, resolveSaveLocation } from '../../utils/httpRequestDraft';

const DEFAULT_REQUEST: HttpRequestItem = {
  id: 'draft-req',
  name: 'Nova requisição',
  method: 'GET',
  url: 'http://{{host}}:{{port}}/winthor/autenticacao/v1/usuariologado',
  params: [],
  headers: [
    { id: 'h-1', key: 'Accept', value: 'application/json', enabled: true }
  ],
  body: { mode: 'none' },
  auth: { type: 'winthor-auth' }
};

export function useHttpClientState() {
  const [collections, setCollections] = useState<HttpCollection[]>([]);
  const [environments, setEnvironments] = useState<HttpEnvironment[]>([]);
  const [selectedEnvId, setSelectedEnvId] = useState<string>('');
  const [currentRequest, setCurrentRequest] = useState<HttpRequestItem>(DEFAULT_REQUEST);
  const currentRequestId = useRef(currentRequest.id);
  currentRequestId.current = currentRequest.id;
  // A requisição como foi aberta ou salva; `null` quando ela só existe na tela (coleção excluída).
  const baseline = useRef<HttpRequestItem | null>(DEFAULT_REQUEST);
  const [response, setResponse] = useState<HttpResponseData | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  // Só o envio mais recente mostra a resposta: ao trocar de requisição, a da anterior não pode aparecer na nova.
  const execution = useRef(0);
  const [history, setHistory] = useState<HttpResponseData[]>([]);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [isImportModalOpen, setIsImportModalOpen] = useState(false);
  const [isEnvModalOpen, setIsEnvModalOpen] = useState(false);
  const [envModalFocusVariable, setEnvModalFocusVariable] = useState<string | undefined>();
  const [isCurlModalOpen, setIsCurlModalOpen] = useState(false);
  const [isAiModalOpen, setIsAiModalOpen] = useState(false);

  const loadData = useCallback(async () => {
    try {
      // Coleções com problema não impedem de usar os ambientes e enviar requisições.
      const loadCollections = api
        .httpListCollections()
        .then((cols) => {
          setCollections(cols || []);
          setLoadError(null);
        })
        .catch((err: any) => setLoadError(err?.message || String(err)));
      const [envs, hist] = await Promise.all([api.httpListEnvironments(), api.httpGetHistory(), loadCollections]);
      setEnvironments(envs || []);
      setHistory(hist || []);
      if (envs && envs.length > 0 && !selectedEnvId) {
        setSelectedEnvId(envs[0].id);
      }
    } catch (err: any) {
      showToast(err?.message || 'Não foi possível carregar os ambientes e o histórico.', 'error');
    }
  }, [selectedEnvId]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const currentEnv = environments.find((e) => e.id === selectedEnvId) || environments[0];
  const activeToken = currentEnv?.variables?.find((v) => v.key.toUpperCase() === 'TOKEN')?.value;
  const environmentVariables = useMemo(() => environmentToVariableMap(currentEnv), [currentEnv]);
  const currentCollection = collections.find((c) => c.id === currentRequest.collectionId);

  const openEnvModal = (focusVariable?: string) => {
    setEnvModalFocusVariable(focusVariable);
    setIsEnvModalOpen(true);
  };

  const handleExecute = async () => {
    if (!currentRequest.url.trim()) {
      showToast('Por favor, informe a URL da requisição.', 'info');
      return;
    }

    const current = ++execution.current;
    setIsLoading(true);
    setResponse(null);

    try {
      const res = await api.httpExecute({
        request: currentRequest,
        environmentId: currentEnv?.id,
        environmentVariables,
        activeToken
      });

      if (current === execution.current) setResponse(res);
      const updatedHist = await api.httpGetHistory();
      setHistory(updatedHist || []);
    } catch (err: any) {
      showToast(err?.message || 'Erro inesperado ao executar requisição.', 'error');
    } finally {
      if (current === execution.current) setIsLoading(false);
    }
  };

  /** Troca a requisição da tela; a resposta da anterior sai junto. */
  const openRequest = (request: HttpRequestItem, savedAs: HttpRequestItem | null = request) => {
    execution.current++;
    baseline.current = savedAs;
    setCurrentRequest(request);
    setResponse(null);
    setIsLoading(false);
  };

  const confirmDiscardEdits = async (): Promise<boolean> => {
    if (!hasUnsavedEdits(currentRequest, baseline.current)) return true;
    return requestConfirm({
      title: 'Descartar alterações?',
      message: `"${currentRequest.name}" tem alterações que não foram salvas.`,
      confirmLabel: 'Descartar',
      tone: 'warning'
    });
  };

  const handleSelectRequest = async (request: HttpRequestItem) => {
    // Clicar na que já está aberta não apaga a resposta dela.
    if (request.id === currentRequest.id && !hasUnsavedEdits(currentRequest, request)) return;
    if (await confirmDiscardEdits()) openRequest(request);
  };

  const handleSaveRequest = async () => {
    try {
      // Sem coleção o backend não tem onde gravar: usa a primeira ou cria uma na hora.
      const location = resolveSaveLocation(currentRequest, collections);
      let collectionId = location.collectionId;
      if (!collectionId) {
        const created = await api.httpSaveCollection({
          id: newHttpId(),
          name: 'Minhas requisições',
          folders: [],
          requests: []
        });
        collectionId = created.id;
      }
      const toSave: HttpRequestItem = {
        ...currentRequest,
        id: currentRequest.id === DEFAULT_REQUEST.id ? newHttpId() : currentRequest.id,
        name: currentRequest.name.trim() || 'Requisição sem nome',
        collectionId,
        folderId: location.folderId
      };
      await api.httpSaveRequest(toSave);
      if (currentRequestId.current === currentRequest.id) baseline.current = toSave;
      setCurrentRequest((onScreen) => afterSave(onScreen, currentRequest, toSave));
      const updatedCols = await api.httpListCollections();
      setCollections(updatedCols || []);
      const collectionName = (updatedCols || []).find((c) => c.id === collectionId)?.name;
      showToast(`"${toSave.name}" salva${collectionName ? ` em ${collectionName}` : ''}.`, 'success');
    } catch (err: any) {
      showToast(err?.message || 'Falha ao salvar requisição.', 'error');
    }
  };

  const handleNewRequest = async (collectionId?: string, folderId?: string) => {
    if (!(await confirmDiscardEdits())) return;
    const newReq: HttpRequestItem = {
      id: newHttpId(),
      name: 'Nova requisição',
      method: 'GET',
      url: 'http://{{host}}:{{port}}/',
      params: [],
      headers: [],
      body: { mode: 'none' },
      auth: { type: 'inherit' },
      collectionId,
      folderId
    };
    openRequest(newReq);
  };

  const handleDeleteRequest = async (collectionId: string, requestId: string) => {
    const target = collections.find((c) => c.id === collectionId)?.requests.find((r) => r.id === requestId);
    const confirmed = await requestConfirm({
      title: 'Excluir requisição?',
      message: `"${target?.name || requestId}" sai da coleção. Não dá para desfazer.`,
      confirmLabel: 'Excluir',
      tone: 'danger'
    });
    if (!confirmed) return;
    try {
      await api.httpDeleteRequest(collectionId, requestId);
      showToast('Requisição removida.', 'info');
      const updatedCols = await api.httpListCollections();
      setCollections(updatedCols || []);
      if (currentRequest.id === requestId) {
        openRequest(DEFAULT_REQUEST);
      }
    } catch (err: any) {
      showToast(err?.message || 'Falha ao excluir requisição.', 'error');
    }
  };

  const handleDeleteCollection = async (id: string) => {
    const target = collections.find((c) => c.id === id);
    const count = target?.requests.length ?? 0;
    const contents = count === 0 ? '' : count === 1 ? ' e a requisição dela' : ` e as ${count} requisições dela`;
    const confirmed = await requestConfirm({
      title: 'Excluir coleção?',
      message: `Excluir "${target?.name || id}"${contents}? Não dá para desfazer.`,
      confirmLabel: 'Excluir',
      tone: 'danger'
    });
    if (!confirmed) return;
    try {
      await api.httpDeleteCollection(id);
      showToast('Coleção removida.', 'info');
      if (currentRequest.collectionId === id) {
        baseline.current = null;
        setCurrentRequest((prev) => ({ ...prev, collectionId: undefined, folderId: undefined }));
      }
      const updatedCols = await api.httpListCollections();
      setCollections(updatedCols || []);
    } catch (err: any) {
      showToast(err?.message || 'Falha ao excluir coleção.', 'error');
    }
  };

  const handleImportSuccess = (result: PostmanImportResult) => {
    if (result.collection) {
      setCollections((prev) => [...prev, result.collection!]);
      // Com algo por salvar na tela, a coleção entra na lista e a requisição aberta continua onde está.
      if (result.collection.requests.length > 0 && !hasUnsavedEdits(currentRequest, baseline.current)) {
        openRequest(result.collection.requests[0]);
      }
    } else {
      loadData();
    }
  };

  /** Mostra na hora e volta ao que estava se não gravar. Devolve se gravou. */
  const handleSaveEnvironments = async (envs: HttpEnvironment[]): Promise<boolean> => {
    const previous = environments;
    setEnvironments(envs);
    try {
      await api.httpSaveEnvironments(envs);
      return true;
    } catch (err: any) {
      setEnvironments((current) => (current === envs ? previous : current));
      showToast(err?.message || 'Não foi possível salvar os ambientes.', 'error');
      return false;
    }
  };

  const handleUpdateActiveToken = async (newToken: string) => {
    if (!currentEnv) return;
    const updatedEnvs = environments.map((env) => {
      if (env.id !== currentEnv.id) return env;
      const existingTokenIndex = env.variables.findIndex((v) => v.key.toUpperCase() === 'TOKEN');
      const updatedVars = [...env.variables];
      if (existingTokenIndex >= 0) {
        updatedVars[existingTokenIndex] = {
          ...updatedVars[existingTokenIndex],
          value: newToken,
          enabled: true
        };
      } else {
        updatedVars.push({
          id: newHttpId(),
          key: 'TOKEN',
          value: newToken,
          enabled: true
        });
      }
      return { ...env, variables: updatedVars };
    });

    if (await handleSaveEnvironments(updatedEnvs)) showToast('Variável {{TOKEN}} atualizada no ambiente ativo.', 'success');
  };

  const handleRestoreHistory = async (historyItem: HttpResponseData) => {
    const restored = requestFromHistory(historyItem, collections);
    if (!restored) {
      showToast('Esta chamada não guardou os dados da requisição.', 'info');
      return;
    }
    if (!(await confirmDiscardEdits())) return;
    openRequest(restored);
    setResponse(historyItem);
  };

  const handleClearHistory = async () => {
    const confirmed = await requestConfirm({
      title: 'Limpar histórico?',
      message: `${history.length === 1 ? 'A chamada registrada será apagada' : `As ${history.length} chamadas registradas serão apagadas`}. As coleções continuam como estão.`,
      confirmLabel: 'Limpar',
      tone: 'danger'
    });
    if (!confirmed) return;
    try {
      await api.httpClearHistory();
      setHistory([]);
      showToast('Histórico limpo com sucesso!', 'info');
    } catch (err: any) {
      showToast(err?.message || 'Falha ao limpar histórico.', 'error');
    }
  };

  /** Preenche a requisição aberta com o comando; devolve `false` se a pessoa preferiu manter o que editou. */
  const handleImportCurl = async (parsed: Partial<HttpRequestItem>): Promise<boolean> => {
    if (!(await confirmDiscardEdits())) return false;
    // O comando é a chamada inteira: parâmetro, header ou body que ele não traz não fica do que estava antes.
    openRequest(
      {
        ...currentRequest,
        method: parsed.method || 'GET',
        url: parsed.url || '',
        params: [],
        headers: parsed.headers || [],
        body: parsed.body || { mode: 'none' },
        auth: parsed.auth || { type: 'none' }
      },
      baseline.current
    );
    return true;
  };

  return {
    collections,
    loadError,
    environments,
    selectedEnvId,
    setSelectedEnvId,
    currentRequest,
    setCurrentRequest,
    response,
    isLoading,
    history,
    activeToken,
    currentEnv,
    environmentVariables,
    currentCollection,
    openEnvModal,
    envModalFocusVariable,
    isImportModalOpen,
    setIsImportModalOpen,
    isEnvModalOpen,
    setIsEnvModalOpen,
    isCurlModalOpen,
    setIsCurlModalOpen,
    isAiModalOpen,
    setIsAiModalOpen,
    handleExecute,
    handleSelectRequest,
    handleSaveRequest,
    handleNewRequest,
    handleDeleteRequest,
    handleDeleteCollection,
    handleImportSuccess,
    handleSaveEnvironments,
    handleUpdateActiveToken,
    handleRestoreHistory,
    handleClearHistory,
    handleImportCurl,
    loadData
  };
}
