import React from 'react';
import type { McpTransportKind } from '../../../../../shared/mcpHub';
import {
  SETTINGS_BUTTON_CLASS,
  SETTINGS_GRID_2,
  SETTINGS_INPUT_CLASS,
  SETTINGS_PRIMARY_BUTTON_CLASS,
  SETTINGS_SELECT_CLASS,
  SETTINGS_TEXTAREA_CLASS,
  SettingsField
} from '../SettingsCard';

export interface McpServerDraft {
  id: string;
  name: string;
  transport: McpTransportKind;
  url: string;
  headers: string;
  command: string;
  args: string;
  env: string;
}

interface McpServerFormProps {
  draft: McpServerDraft;
  onChange: (draft: McpServerDraft) => void;
  onCancel: () => void;
  onSave: () => void;
}

/** Cadastro de um servidor MCP à mão, no pé do cartão. */
export const McpServerForm: React.FC<McpServerFormProps> = ({ draft, onChange, onCancel, onSave }) => {
  const set = (patch: Partial<McpServerDraft>) => onChange({ ...draft, ...patch });
  return (
    <div className="border-t border-border pt-4 space-y-4">
      <h4 className="text-[13px] font-semibold text-foreground">{draft.id ? `Editar ${draft.name}` : 'Novo servidor'}</h4>
      <div className={SETTINGS_GRID_2}>
        <SettingsField label="Nome" htmlFor="mcp-name">
          <input id="mcp-name" className={SETTINGS_INPUT_CLASS} value={draft.name} onChange={(e) => set({ name: e.target.value })} placeholder="jira" />
        </SettingsField>
        <SettingsField label="Tipo" htmlFor="mcp-transport">
          <select id="mcp-transport" className={SETTINGS_SELECT_CLASS} value={draft.transport} onChange={(e) => set({ transport: e.target.value as McpTransportKind })}>
            <option value="http">HTTP (endereço)</option>
            <option value="sse">SSE (endereço)</option>
            <option value="stdio">stdio (comando local)</option>
          </select>
        </SettingsField>
        {draft.transport === 'stdio' ? (
          <>
            <SettingsField label="Comando" htmlFor="mcp-command">
              <input id="mcp-command" className={SETTINGS_INPUT_CLASS} value={draft.command} onChange={(e) => set({ command: e.target.value })} placeholder="npx" />
            </SettingsField>
            <SettingsField label="Argumentos" htmlFor="mcp-args" hint="Separados por espaço.">
              <input id="mcp-args" className={SETTINGS_INPUT_CLASS} value={draft.args} onChange={(e) => set({ args: e.target.value })} />
            </SettingsField>
            <SettingsField label="Variáveis de ambiente" htmlFor="mcp-env" hint="Uma por linha." className="@2xl:col-span-2">
              <textarea id="mcp-env" className={SETTINGS_TEXTAREA_CLASS} rows={3} value={draft.env} onChange={(e) => set({ env: e.target.value })} placeholder="NOME: valor" />
            </SettingsField>
          </>
        ) : (
          <>
            <SettingsField label="Endereço" htmlFor="mcp-url" className="@2xl:col-span-2">
              <input id="mcp-url" className={SETTINGS_INPUT_CLASS} value={draft.url} onChange={(e) => set({ url: e.target.value })} placeholder="https://mcp-jira.exemplo.com/mcp" />
            </SettingsField>
            <SettingsField label="Cabeçalhos" htmlFor="mcp-headers" hint="Um por linha." className="@2xl:col-span-2">
              <textarea id="mcp-headers" className={SETTINGS_TEXTAREA_CLASS} rows={3} value={draft.headers} onChange={(e) => set({ headers: e.target.value })} placeholder="Authorization: Bearer …" />
            </SettingsField>
          </>
        )}
      </div>
      <div className="flex justify-end gap-2">
        <button type="button" className={SETTINGS_BUTTON_CLASS} onClick={onCancel}>
          Cancelar
        </button>
        <button type="button" className={SETTINGS_PRIMARY_BUTTON_CLASS} onClick={onSave}>
          Salvar servidor
        </button>
      </div>
    </div>
  );
};
