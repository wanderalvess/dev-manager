import React, { useState } from 'react';
import { Copy, Database, Pencil, Plus, Trash2 } from 'lucide-react';
import type { AppSettings, DatabaseConnectionConfig } from '../../../../../shared/types';
import { ConnectionModal } from '../../database/ConnectionModal';
import { requestConfirm } from '../../ui/confirmService';
import { DEFAULT_PORTS } from '../../../utils/dbPageTypes';
import { NEW_CONNECTION_DRAFT, connectionForTest, connectionToSave, duplicateDraft, upsertConnection } from '../../../utils/dbConnectionDraft';

interface DatabaseConnectionsCardProps {
  settings: AppSettings;
  setSettings: React.Dispatch<React.SetStateAction<AppSettings>>;
}

/** As conexões de banco da tela Banco de Dados, também em Configurações. As mudanças entram no rascunho e valem ao salvar. */
export const DatabaseConnectionsCard: React.FC<DatabaseConnectionsCardProps> = ({ settings, setSettings }) => {
  const connections = settings.databaseConnections || [];
  const [editing, setEditing] = useState<Partial<DatabaseConnectionConfig> | null>(null);
  const [testResult, setTestResult] = useState<{ success: boolean; message: string; version?: string } | null>(null);
  const [isTesting, setIsTesting] = useState(false);

  const open = (draft: Partial<DatabaseConnectionConfig>) => {
    setTestResult(null);
    setEditing(draft);
  };

  const save = (e: React.FormEvent) => {
    e.preventDefault();
    const config = editing ? connectionToSave(editing) : null;
    if (!config) return;
    setSettings({ ...settings, databaseConnections: upsertConnection(connections, config) });
    setEditing(null);
  };

  const remove = async (conn: DatabaseConnectionConfig) => {
    const ok = await requestConfirm({
      title: 'Excluir conexão?',
      message: `A conexão "${conn.name}" e a configuração de backup dela serão removidas ao salvar as configurações.`,
      confirmLabel: 'Excluir',
      tone: 'danger'
    });
    if (!ok) return;
    setSettings({
      ...settings,
      databaseConnections: connections.filter((c) => c.id !== conn.id),
      backupConfigs: (settings.backupConfigs || []).filter((b) => b.connectionId !== conn.id)
    });
  };

  const test = async () => {
    if (!editing || !window.electronAPI?.testDbConnection) return;
    setIsTesting(true);
    setTestResult(null);
    try {
      setTestResult(await window.electronAPI.testDbConnection(connectionForTest(editing)));
    } catch (err: any) {
      setTestResult({ success: false, message: err?.message || 'Falha ao executar teste de conexão.' });
    } finally {
      setIsTesting(false);
    }
  };

  return (
    <div className="cockpit-panel rounded-xl p-5 space-y-3 border border-border" id="field-databaseConnections">
      <div className="flex items-center justify-between pb-1 border-b border-border/60">
        <h3 className="text-sm font-semibold text-foreground flex items-center gap-2">
          <Database className="w-4 h-4 text-info" /> Conexões de banco de dados
        </h3>
        <button
          type="button"
          onClick={() => open({ ...NEW_CONNECTION_DRAFT })}
          className="px-3 py-1.5 bg-card border border-border hover:bg-muted rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer"
        >
          <Plus className="w-3.5 h-3.5" /> Nova conexão
        </button>
      </div>
      <p className="text-xs text-muted-foreground">
        As mesmas conexões da tela <strong>Banco de Dados</strong>. A senha fica criptografada; deixe em branco ao editar para manter a salva.
      </p>

      {connections.length === 0 ? (
        <p className="text-xs text-muted-foreground">Nenhuma conexão cadastrada.</p>
      ) : (
        <ul className="rounded-xl border border-border divide-y divide-border/60">
          {connections.map((c) => (
            <li key={c.id} className="px-3 py-2 flex items-center gap-3 text-xs">
              <span className="font-bold text-foreground">{c.name}</span>
              <span className="text-2xs uppercase text-muted-foreground">{c.type}</span>
              <span className="font-mono text-2xs text-muted-foreground truncate">
                {c.user}@{c.host}:{c.port}/{c.database}
              </span>
              {c.isDefault && <span className="text-2xs font-bold text-info">padrão</span>}
              {c.isProduction && <span className="text-2xs font-bold text-danger">produção</span>}
              {c.readOnly && <span className="text-2xs font-bold text-warning">somente leitura</span>}
              <span className="ml-auto flex items-center gap-1">
                <button type="button" onClick={() => open({ ...c, password: '' })} aria-label={`Editar ${c.name}`} title="Editar" className="p-1.5 rounded-md hover:bg-muted cursor-pointer">
                  <Pencil className="w-3.5 h-3.5" />
                </button>
                <button type="button" onClick={() => open(duplicateDraft({ ...c, password: '' }, connections))} aria-label={`Duplicar ${c.name}`} title="Duplicar" className="p-1.5 rounded-md hover:bg-muted cursor-pointer">
                  <Copy className="w-3.5 h-3.5" />
                </button>
                <button type="button" onClick={() => remove(c)} aria-label={`Excluir ${c.name}`} title="Excluir" className="p-1.5 rounded-md hover:bg-muted text-danger cursor-pointer">
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </span>
            </li>
          ))}
        </ul>
      )}

      <ConnectionModal
        isOpen={editing !== null}
        onClose={() => setEditing(null)}
        editingConn={editing || {}}
        setEditingConn={(v) => setEditing((prev) => (typeof v === 'function' ? v(prev || {}) : v))}
        testResult={testResult}
        isTesting={isTesting}
        onTestConnection={test}
        onSaveConnection={save}
        defaultPorts={DEFAULT_PORTS}
      />
    </div>
  );
};
