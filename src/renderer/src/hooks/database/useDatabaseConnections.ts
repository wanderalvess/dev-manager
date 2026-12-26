import React, { useCallback, useEffect, useMemo, useState } from 'react';
import type { AppSettings, DatabaseConnectionConfig, DbConnectionTestResult, SqlSnippet } from '../../../../shared/types';
import { NEW_CONNECTION_DRAFT, connectionForTest, connectionToSave, duplicateDraft } from '../../utils/dbConnectionDraft';
import { dropBackupConfig, removeConnection, storeConnection } from '../../utils/dbConnectionStore';
import { requestConfirm, showNotice } from '../../components/ui/confirmService';

interface UseDatabaseConnectionsParams {
  settingsVersion?: number;
  setSql: React.Dispatch<React.SetStateAction<string>>;
  setCustomSnippets: React.Dispatch<React.SetStateAction<SqlSnippet[]>>;
}

const errorText = (err: unknown): string => (err instanceof Error ? err.message : String(err)).replace(/^Error invoking remote method '[^']+': (Error: )?/, '');

/** Configurações, lista de conexões, conexão ativa e o fluxo do modal de conexão. */
export function useDatabaseConnections({ settingsVersion, setSql, setCustomSnippets }: UseDatabaseConnectionsParams) {
  const [connections, setConnections] = useState<DatabaseConnectionConfig[]>([]);
  const [activeConnectionId, setActiveConnectionId] = useState<string>('');
  const [settings, setSettings] = useState<AppSettings | null>(null);

  const [isModalOpen, setIsModalOpen] = useState<boolean>(false);
  const [editingConn, setEditingConn] = useState<Partial<DatabaseConnectionConfig>>({
    type: 'oracle',
    name: 'Oracle Principal',
    host: 'localhost',
    port: 1521,
    database: 'XEPDB1',
    user: 'system',
    password: '',
    oracleMode: 'serviceName'
  });
  const [testResult, setTestResult] = useState<DbConnectionTestResult | null>(null);
  const [isTesting, setIsTesting] = useState<boolean>(false);

  const [isSaving, setIsSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  const activeConnection = useMemo(() => {
    return connections.find((c) => c.id === activeConnectionId) || connections[0] || null;
  }, [connections, activeConnectionId]);

  // Carregar Configurações e Conexões
  const loadSettings = useCallback(async () => {
    if (window.electronAPI?.getSettings) {
      try {
        const st = await window.electronAPI.getSettings();
        setSettings(st);
        const conns = st.databaseConnections || [];
        setConnections(conns);

        if (st.savedSqlSnippets && Array.isArray(st.savedSqlSnippets) && st.savedSqlSnippets.length > 0) {
          setCustomSnippets(st.savedSqlSnippets);
        }

        if (conns.length > 0 && !activeConnectionId) {
          const defaultConn = conns.find((c) => c.isDefault) || conns[0];
          setActiveConnectionId(defaultConn.id);
          if (defaultConn.type === 'oracle') {
            setSql('SELECT 1 FROM DUAL');
          } else {
            setSql('SELECT 1');
          }
        }
      } catch (err) {
        console.error('Erro ao carregar configurações de conexões:', err);
      }
    }
  }, [activeConnectionId, setCustomSnippets, setSql]);

  useEffect(() => {
    loadSettings();
  }, [loadSettings, settingsVersion]);

  // Testar Conexão do Formulário
  const testDraft = async (draft: Partial<DatabaseConnectionConfig>) => {
    if (!window.electronAPI?.testDbConnection) return;
    setIsTesting(true);
    setTestResult(null);
    try {
      const fullConfig = connectionForTest(draft);
      const res = await window.electronAPI.testDbConnection(fullConfig);
      setTestResult(res);
    } catch (err: any) {
      setTestResult({
        success: false,
        message: err.message || 'Falha ao executar teste de conexão.'
      });
    } finally {
      setIsTesting(false);
    }
  };

  const handleTestConnection = () => testDraft(editingConn);

  /** A pessoa conferiu a chave do servidor SSH: guarda no formulário e repete o teste, agora até o banco. */
  const handleTrustSshHostKey = (hostKey: string) => {
    if (!editingConn.ssh) return;
    const draft = { ...editingConn, ssh: { ...editingConn.ssh, hostKey } };
    setEditingConn(draft);
    void testDraft(draft);
  };

  // Salvar Conexão do Modal
  const handleSaveConnection = async (e: React.FormEvent) => {
    e.preventDefault();
    const fullConfig = connectionToSave(editingConn);
    if (!fullConfig) {
      setSaveError('Preencha nome, host e usuário.');
      return;
    }
    setIsSaving(true);
    setSaveError(null);
    try {
      // A lista só muda depois de gravada: antes, uma falha deixava o nome novo na tela e o antigo no disco
      setConnections(await storeConnection(window.electronAPI, fullConfig));
      setActiveConnectionId(fullConfig.id);
      setIsModalOpen(false);
    } catch (err) {
      setSaveError(`A conexão não foi salva. ${errorText(err)}`);
    } finally {
      setIsSaving(false);
    }
  };

  const handleDeleteConnection = async (id: string) => {
    if (await requestConfirm({ title: 'Excluir conexão?', message: 'Tem certeza que deseja excluir esta conexão?', confirmLabel: 'Excluir', tone: 'danger' })) {
      let updated: DatabaseConnectionConfig[];
      try {
        updated = await removeConnection(window.electronAPI, id);
      } catch (err) {
        await showNotice({ title: 'A conexão não foi excluída', message: errorText(err) });
        return;
      }
      setConnections(updated);
      if (activeConnectionId === id && updated.length > 0) {
        setActiveConnectionId(updated[0].id);
      }
      // A config de backup/agendamento da conexão excluída ficaria órfã nas configurações
      try {
        await dropBackupConfig(window.electronAPI, id);
      } catch (err) {
        await showNotice({ title: 'O backup agendado da conexão continua gravado', message: `A conexão foi excluída, mas o agendamento dela não. ${errorText(err)}` });
      }
    }
  };

  const handleOpenCreateModal = () => {
    setEditingConn({ ...NEW_CONNECTION_DRAFT });
    setTestResult(null);
    setSaveError(null);
    setIsModalOpen(true);
  };

  const handleOpenDuplicateModal = (conn: DatabaseConnectionConfig) => {
    setEditingConn(duplicateDraft(conn, connections));
    setTestResult(null);
    setSaveError(null);
    setIsModalOpen(true);
  };

  const handleOpenEditModal = (conn: DatabaseConnectionConfig) => {
    setEditingConn({ ...conn });
    setTestResult(null);
    setSaveError(null);
    setIsModalOpen(true);
  };

  return {
    connections,
    activeConnectionId,
    setActiveConnectionId,
    activeConnection,
    settings,
    setSettings,
    isModalOpen,
    setIsModalOpen,
    editingConn,
    setEditingConn,
    testResult,
    isTesting,
    isSaving,
    saveError,
    handleTestConnection,
    handleTrustSshHostKey,
    handleSaveConnection,
    handleDeleteConnection,
    handleOpenCreateModal,
    handleOpenDuplicateModal,
    handleOpenEditModal
  };
}
