import React, { useEffect, useRef } from 'react';
import { AlertTriangle, FileCode2, RotateCw, Search, X } from 'lucide-react';
import type { DatabaseConnectionConfig, QueryResult } from '../../../../../shared/types';
import { Modal } from '../../ui/Modal';
import { useRecordForm, type RecordTarget, type RunLookup } from '../../../hooks/database/useRecordForm';
import { fieldOf, type RecordFieldFilter, type RecordFormMode } from '../../../utils/recordForm';
import type { TxMode } from '../../../utils/databaseSessionUtils';
import { SqlErrorPanel } from '../SqlErrorPanel';
import { SqlSnippetBox } from '../SqlSnippetBox';
import { RecordFieldRow } from './RecordFieldRow';

interface RecordFormModalProps {
  target: RecordTarget;
  connection: DatabaseConnectionConfig;
  txMode: TxMode;
  runStatement: (sql: string) => Promise<QueryResult>;
  runLookup: RunLookup;
  onSaved: (target: RecordTarget, result: QueryResult) => void;
  /** Leva o comando gerado para o editor e fecha o formulário. */
  onSendToEditor: (sql: string) => void;
  onInsertInto: (table: string, values: Record<string, string>) => void;
  onClose: () => void;
}

const TITLE: Record<RecordFormMode, string> = { insert: 'Inserir registro', duplicate: 'Duplicar registro', edit: 'Editar registro' };
const SAVE_LABEL: Record<RecordFormMode, string> = { insert: 'Inserir registro', duplicate: 'Inserir cópia', edit: 'Gravar alterações' };
const FILTERS: Array<{ id: RecordFieldFilter; label: string }> = [
  { id: 'essential', label: 'Obrigatórias' },
  { id: 'filled', label: 'Preenchidas' },
  { id: 'all', label: 'Todas' }
];

/** Inserir, duplicar ou editar um registro por formulário, vendo o comando que será executado na sessão do editor. */
export const RecordFormModal: React.FC<RecordFormModalProps> = ({
  target, connection, txMode, runStatement, runLookup, onSaved, onSendToEditor, onInsertInto, onClose
}) => {
  const form = useRecordForm({ target, connection, runStatement, onSaved });
  const isEdit = target.mode === 'edit';
  const isReadOnly = !!connection.readOnly;
  const missing = new Set(form.missing);

  // Assim que as colunas chegam, o cursor vai para o primeiro campo a preencher (uma vez só: depois é de quem digita)
  const hasFocused = useRef(false);
  const firstField = form.visible.find((c) => missing.has(c.name)) ?? form.visible[0];
  useEffect(() => {
    if (hasFocused.current || form.isLoading || !firstField) return;
    hasFocused.current = true;
    document.getElementById(`record-${firstField.name}`)?.focus();
  }, [form.isLoading, firstField]);

  const saveMode = isReadOnly
    ? 'Conexão somente leitura: copie o comando para usar em outro lugar.'
    : txMode === 'manual'
      ? 'Modo manual: fica pendente até o Commit (F11).'
      : 'Auto-commit: grava no banco na hora.';

  return (
    <Modal
      open
      onClose={onClose}
      bare
      closeOnBackdrop={false}
      closeOnEscape={false}
      ariaLabel={`${TITLE[target.mode]} em ${target.table}`}
      panelClassName="bg-card w-full max-w-6xl h-[88vh] rounded-xl border border-border shadow-lg flex flex-col overflow-hidden animate-fade-in"
    >
      <header className="px-4 py-3 border-b border-border flex items-center justify-between gap-3 shrink-0">
        <div className="min-w-0">
          <h2 className="text-sm font-semibold text-foreground truncate">
            {TITLE[target.mode]} em <span className="font-mono">{target.table}</span>
          </h2>
          <p className="text-xs text-muted-foreground truncate">
            {connection.name}
            {connection.isProduction && <strong className="ml-2 text-danger">PRODUÇÃO</strong>}
          </p>
        </div>
        <button type="button" onClick={onClose} aria-label="Fechar" className="p-1.5 rounded text-muted-foreground hover:text-foreground hover:bg-muted cursor-pointer">
          <X className="w-4 h-4" />
        </button>
      </header>

      <div className="flex-1 min-h-0 overflow-y-auto lg:overflow-hidden grid lg:grid-cols-[minmax(0,1fr)_minmax(0,24rem)]">
        <div className="flex flex-col min-h-0 lg:border-r border-border">
          <div className="flex flex-wrap items-center gap-2 px-4 py-2 border-b border-border shrink-0">
            <div className="relative flex-1 min-w-48">
              <Search className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-muted-foreground" />
              <input
                type="text"
                value={form.search}
                onChange={(e) => form.setSearch(e.target.value)}
                placeholder="Procurar coluna por nome ou comentário..."
                aria-label="Procurar coluna"
                className="w-full rounded-md border border-input bg-background pl-8 pr-2 py-1.5 text-xs text-foreground placeholder:text-muted-foreground focus:outline-hidden focus:border-primary"
              />
            </div>
            <div role="group" aria-label="Colunas exibidas" className="flex rounded-md border border-border overflow-hidden">
              {FILTERS.map((f) => (
                <button
                  key={f.id}
                  type="button"
                  aria-pressed={form.filter === f.id}
                  onClick={() => form.setFilter(f.id)}
                  className={`px-2.5 py-1.5 text-xs font-semibold cursor-pointer transition-colors ${form.filter === f.id ? 'bg-primary text-primary-foreground' : 'bg-card text-muted-foreground hover:text-foreground'}`}
                >
                  {f.label}
                </button>
              ))}
            </div>
          </div>

          <div className="lg:flex-1 lg:min-h-0 lg:overflow-y-auto py-1 divide-y divide-border/50">
            {form.isLoading ? (
              <p className="p-6 flex items-center justify-center gap-2 text-xs text-muted-foreground">
                <RotateCw className="w-3.5 h-3.5 animate-spin text-primary" /> Lendo as colunas de {target.table}...
              </p>
            ) : form.loadError ? (
              <p className="p-4 text-xs text-danger whitespace-pre-wrap select-text">{form.loadError}</p>
            ) : form.visible.length === 0 ? (
              <p className="p-6 text-center text-xs text-muted-foreground">
                {form.search ? 'Nenhuma coluna com esse nome.' : 'Nada para mostrar neste filtro. Escolha "Todas" para ver as colunas.'}
              </p>
            ) : (
              form.visible.map((c) => (
                <RecordFieldRow
                  key={c.name}
                  column={c}
                  field={fieldOf(form.fields, c.name)}
                  connection={connection}
                  isMissing={missing.has(c.name)}
                  isChanged={isEdit && form.changedColumns.has(c.name)}
                  onChange={form.setField}
                  runLookup={runLookup}
                />
              ))
            )}
          </div>
        </div>

        <aside className="flex flex-col gap-3 p-4 min-h-0 lg:overflow-y-auto bg-muted/20">
          {form.sql ? (
            <SqlSnippetBox label="Comando que será executado" code={form.sql} className="lg:max-h-[55%]" />
          ) : (
            <p className="rounded-lg border border-dashed border-border p-4 text-xs text-muted-foreground">
              {isEdit ? 'Mude um valor para ver o UPDATE aqui.' : 'Preencha um campo para ver o INSERT aqui.'}
            </p>
          )}
          {form.missing.length > 0 && !form.isLoading && (
            <p className="flex gap-2 text-xs text-foreground leading-relaxed">
              <AlertTriangle className="w-3.5 h-3.5 mt-0.5 text-warning shrink-0" />
              <span>
                Obrigatórias sem valor: <span className="font-mono">{form.missing.join(', ')}</span>. Pode gravar assim se o próprio banco as preenche
                (trigger ou auto incremento).
              </span>
            </p>
          )}
          {target.mode === 'duplicate' && !form.failure && (
            <p className="text-xs text-muted-foreground leading-relaxed">Troque a chave primária antes de inserir a cópia.</p>
          )}
          <p className="text-2xs text-muted-foreground leading-relaxed">
            Para usar uma expressão do banco, comece com <code className="font-mono text-foreground">=</code>. Exemplos:{' '}
            <code className="font-mono text-foreground">=SYSDATE</code>, <code className="font-mono text-foreground">=(SELECT MAX(ID) + 1 FROM T)</code>.
          </p>
        </aside>
      </div>

      {form.failure && (
        <div className="shrink-0 max-h-[45%] overflow-y-auto border-t border-border p-3">
          <SqlErrorPanel fallbackTitle="O banco recusou o registro" error={form.failure.error} sql={form.failure.sql} connection={connection} onInsertInto={onInsertInto} />
        </div>
      )}

      <footer className="px-4 py-3 border-t border-border flex flex-wrap items-center justify-between gap-3 shrink-0">
        <span className="text-xs text-muted-foreground">
          {saveMode}
          {form.problems.length > 0 && <span className="ml-2 text-warning">Confira: {form.problems.join(', ')}</span>}
        </span>
        <span className="flex items-center gap-2">
          <button type="button" onClick={onClose} className="px-3 py-1.5 rounded-md text-xs font-semibold text-muted-foreground hover:text-foreground hover:bg-muted cursor-pointer">
            Cancelar
          </button>
          <button
            type="button"
            disabled={!form.sql}
            onClick={() => onSendToEditor(form.sql)}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-border bg-card hover:bg-muted text-xs font-semibold text-foreground cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <FileCode2 className="w-3.5 h-3.5" /> Levar para o editor
          </button>
          <button
            type="button"
            disabled={!form.sql || form.isSaving || isReadOnly}
            onClick={form.save}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-primary text-primary-foreground hover:bg-primary/90 text-xs font-semibold cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {form.isSaving && <RotateCw className="w-3.5 h-3.5 animate-spin" />}
            {form.isSaving ? 'Gravando...' : SAVE_LABEL[target.mode]}
          </button>
        </span>
      </footer>
    </Modal>
  );
};
