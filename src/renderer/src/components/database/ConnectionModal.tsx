import React from 'react';
import { Database, X } from 'lucide-react';
import { DatabaseConnectionConfig, DatabaseType, DbConnectionTestResult, OracleTnsEntry } from '../../../../shared/types';
import { OracleTnsSelector } from './OracleTnsSelector';
import { OracleThickClientSection } from './OracleThickClientSection';
import { ConnectionCredentialsSection } from './ConnectionCredentialsSection';
import { ConnectionSshSection } from './ConnectionSshSection';
import { ConnectionOptionsSection } from './ConnectionOptionsSection';
import { ConnectionTimeoutField } from './ConnectionTimeoutField';
import { ConnectionTestFeedback } from './ConnectionTestFeedback';
import { ConnectionModalFooter } from './ConnectionModalFooter';
import { Modal } from '../ui/Modal';
import { withDraftType } from '../../utils/dbConnectionDraft';

export interface ConnectionModalProps {
  isOpen: boolean;
  onClose: () => void;
  editingConn: Partial<DatabaseConnectionConfig>;
  setEditingConn: React.Dispatch<React.SetStateAction<Partial<DatabaseConnectionConfig>>>;
  testResult: DbConnectionTestResult | null;
  isTesting: boolean;
  onTestConnection: () => void;
  /** Confirma a chave que o servidor SSH apresentou e testa de novo. */
  onTrustSshHostKey: (hostKey: string) => void;
  onSaveConnection: (e: React.FormEvent) => void;
  isSaving: boolean;
  /** Por que a última tentativa de salvar falhou. */
  saveError: string | null;
}

export const ConnectionModal: React.FC<ConnectionModalProps> = ({
  isOpen,
  onClose,
  editingConn,
  setEditingConn,
  testResult,
  isTesting,
  onTestConnection,
  onTrustSshHostKey,
  onSaveConnection,
  isSaving,
  saveError
}) => {
  const handleSelectTnsEntry = (entry: OracleTnsEntry) => {
    setEditingConn((prev) => ({
      ...prev,
      name: prev.name && prev.name !== 'Oracle Local' ? prev.name : entry.alias,
      host: entry.host || 'localhost',
      port: entry.port || 1521,
      database: entry.serviceName || entry.sid || '',
      oracleMode: entry.oracleMode,
      tnsAlias: entry.alias
    }));
  };

  if (!isOpen) return null;

  return (
    <Modal
      open
      onClose={onClose}
      bare
      panelClassName="bg-card border border-border rounded-xl shadow-lg w-full max-w-5xl overflow-hidden animate-fade-in flex flex-col max-h-[90vh]"
      closeOnBackdrop={false}
      closeOnEscape={false}
    >
        <div className="p-4 border-b border-border flex items-center justify-between bg-muted/40 shrink-0">
          <div className="flex items-center space-x-2">
            <Database className="w-4 h-4 text-primary" />
            <h3 className="text-base font-semibold text-foreground">
              {editingConn.id ? 'Editar Conexão' : 'Nova Conexão de Banco'}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-muted-foreground hover:text-foreground text-sm font-bold p-1 rounded-md hover:bg-muted/60 transition-colors cursor-pointer"
            aria-label="Fechar"
            title="Fechar"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={onSaveConnection} className="flex flex-col flex-1 min-h-0 text-xs">
          <div className="flex-1 min-h-0 overflow-y-auto px-5 py-4 grid grid-cols-1 md:grid-cols-2 gap-x-6 gap-y-3 content-start">
            {/* Tipo de Banco */}
            <div>
              <label className="block font-medium text-foreground mb-1">Tipo de Banco</label>
              <div className="grid grid-cols-3 gap-2">
                {(['oracle', 'mysql', 'postgres'] as DatabaseType[]).map((type) => (
                  <button
                    type="button"
                    key={type}
                    onClick={() => setEditingConn((prev) => withDraftType(prev, type))}
                    className={`p-2 rounded-md border text-center font-bold capitalize transition cursor-pointer ${
                      editingConn.type === type
                        ? 'bg-primary/20 border-primary text-primary'
                        : 'bg-background border-border/70 text-muted-foreground hover:border-border'
                    }`}
                  >
                    {type}
                  </button>
                ))}
              </div>
            </div>

            {/* Nome Amigável */}
            <div>
              <label className="block font-medium text-foreground mb-1">Nome da Conexão</label>
              <input
                type="text"
                required
                value={editingConn.name || ''}
                onChange={(e) => setEditingConn({ ...editingConn, name: e.target.value })}
                placeholder="Ex: Oracle Produção"
                className="w-full bg-background border border-border/70 rounded-md p-2 text-foreground focus:outline-hidden focus:border-primary"
              />
            </div>

            {/* Seletor TNS (Oracle) */}
            {editingConn.type === 'oracle' && (
              <div className="md:col-span-2">
                <OracleTnsSelector
                  onSelectEntry={handleSelectTnsEntry}
                  selectedAlias={editingConn.tnsAlias}
                />
              </div>
            )}

            {/* Host e Porta */}
            <div className="grid grid-cols-3 gap-2">
              <div className="col-span-2">
                <label className="block font-medium text-foreground mb-1">Host / Servidor / IP</label>
                <input
                  type="text"
                  required
                  value={editingConn.host || ''}
                  onChange={(e) => setEditingConn({ ...editingConn, host: e.target.value })}
                  placeholder="localhost ou IP do servidor"
                  className="w-full bg-background border border-border/70 rounded-md p-2 text-foreground focus:outline-hidden focus:border-primary font-mono"
                />
              </div>
              <div>
                <label className="block font-medium text-foreground mb-1">Porta</label>
                <input
                  type="number"
                  required
                  value={editingConn.port || ''}
                  onChange={(e) => setEditingConn({ ...editingConn, port: Number(e.target.value) })}
                  className="w-full bg-background border border-border/70 rounded-md p-2 text-foreground focus:outline-hidden focus:border-primary font-mono"
                />
              </div>
            </div>

            {/* Database ou Service Name */}
            <div>
              <div className="mb-1 flex flex-wrap items-center justify-between gap-x-4">
                <span className="font-medium text-foreground">{editingConn.type === 'oracle' ? 'Conectar por' : 'Nome do Banco de Dados'}</span>
                {editingConn.type === 'oracle' && (
                  <span className="flex items-center gap-4">
                    {(['serviceName', 'sid'] as const).map((mode) => (
                      <label key={mode} className="flex items-center gap-1.5 cursor-pointer text-muted-foreground">
                        <input
                          type="radio"
                          name="oracleMode"
                          checked={(editingConn.oracleMode === 'sid' ? 'sid' : 'serviceName') === mode}
                          onChange={() => setEditingConn({ ...editingConn, oracleMode: mode })}
                          className="text-primary focus:ring-0 cursor-pointer"
                        />
                        <span>{mode === 'sid' ? 'SID' : 'Service Name'}</span>
                      </label>
                    ))}
                  </span>
                )}
              </div>
              <input
                type="text"
                required
                aria-label={editingConn.type === 'oracle' ? 'Service Name ou SID' : 'Nome do Banco de Dados'}
                value={editingConn.database || ''}
                onChange={(e) => setEditingConn({ ...editingConn, database: e.target.value })}
                placeholder={editingConn.type === 'oracle' ? 'Ex: XEPDB1 ou ORCL' : 'Ex: dev_db'}
                className="w-full bg-background border border-border/70 rounded-md p-2 text-foreground focus:outline-hidden focus:border-primary font-mono"
              />
            </div>

            {/* Usuário e Senha */}
            <ConnectionCredentialsSection
              editingConn={editingConn}
              setEditingConn={setEditingConn}
            />

            <ConnectionTimeoutField
              value={editingConn.queryTimeoutSeconds}
              onChange={(queryTimeoutSeconds) => setEditingConn({ ...editingConn, queryTimeoutSeconds })}
            />

            {/* Modo Thick / Suporte a Oracle 11g */}
            {editingConn.type === 'oracle' && <OracleThickClientSection editingConn={editingConn} setEditingConn={setEditingConn} />}

            <ConnectionSshSection editingConn={editingConn} setEditingConn={setEditingConn} />

            <ConnectionOptionsSection editingConn={editingConn} setEditingConn={setEditingConn} />
          </div>

          {/* Fora da área que rola: resultado, erro e botões ficam sempre à vista */}
          <div className="shrink-0 border-t border-border bg-card px-5 py-3 space-y-2.5">
            {testResult && (
              <div className="max-h-44 overflow-y-auto">
                <ConnectionTestFeedback testResult={testResult} replacesKey={!!editingConn.ssh?.hostKey} onTrustSshHostKey={onTrustSshHostKey} />
              </div>
            )}
            {saveError && (
              <p role="alert" className="text-xs text-danger">
                {saveError}
              </p>
            )}
            <ConnectionModalFooter isTesting={isTesting} isSaving={isSaving} onTestConnection={onTestConnection} onClose={onClose} />
          </div>
        </form>
    </Modal>
  );
};
