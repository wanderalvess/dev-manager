import React, { useState } from 'react';
import type { KnowledgeBaseSettings } from '../../../../../shared/knowledgeBaseTypes';
import { friendlyKbError } from '../../../utils/knowledgeBaseView';
import { SETTINGS_BUTTON_CLASS, SETTINGS_GRID_2, SETTINGS_INPUT_CLASS, SETTINGS_SELECT_CLASS, SettingsField } from '../SettingsCard';

interface KbChatEngineFieldsProps {
  kb: KnowledgeBaseSettings;
  onChange: (patch: Partial<KnowledgeBaseSettings>) => void;
}

/** Escolha de quem escreve a resposta do chat: o motor de IA do Hub ou o GitHub Copilot CLI (licença já autorizada). */
export const KbChatEngineSelect: React.FC<KbChatEngineFieldsProps> = ({ kb, onChange }) => (
  <SettingsField label="Quem escreve a resposta do chat" htmlFor="kb-chat-engine">
    <select
      id="kb-chat-engine"
      className={SETTINGS_SELECT_CLASS}
      value={kb.chatEngine ?? 'llm'}
      onChange={(e) => onChange({ chatEngine: e.target.value as 'llm' | 'copilot-cli' })}
    >
      <option value="llm">O motor de IA em uso no Hub</option>
      <option value="copilot-cli">GitHub Copilot CLI, com a sua licença</option>
    </select>
  </SettingsField>
);

/** Campos do Copilot CLI, só quando ele é o escolhido. */
export const KbCopilotFields: React.FC<KbChatEngineFieldsProps> = ({ kb, onChange }) => {
  const [testing, setTesting] = useState(false);
  const [status, setStatus] = useState('');
  if (kb.chatEngine !== 'copilot-cli') return null;

  const test = async () => {
    setTesting(true);
    setStatus('');
    try {
      const res = await window.electronAPI.kbTestCopilot();
      setStatus(`Copilot CLI respondeu: ${res.reply}`);
    } catch (err) {
      setStatus(friendlyKbError(err instanceof Error ? err.message : String(err)));
    } finally {
      setTesting(false);
    }
  };

  return (
    <div className="border-t border-border pt-4 space-y-4">
      <p className="max-w-3xl text-xs leading-relaxed text-muted-foreground">
        Instale com <code className="font-mono">npm install -g @github/copilot</code> e rode <code className="font-mono">copilot login</code> uma
        vez no terminal. O Copilot só escreve texto: terminal, arquivos e web ficam desligados, e nenhuma chave é guardada aqui. Os trechos
        da base são enviados a ele.
      </p>
      <div className={SETTINGS_GRID_2}>
        <SettingsField label="Caminho do Copilot CLI" htmlFor="kb-copilot-command" optional>
          <input
            id="kb-copilot-command"
            className={SETTINGS_INPUT_CLASS}
            placeholder="Em branco, usa o do PATH"
            value={kb.copilotCommand ?? ''}
            onChange={(e) => onChange({ copilotCommand: e.target.value })}
          />
        </SettingsField>
        <SettingsField label="Modelo do Copilot" htmlFor="kb-copilot-model" optional>
          <input
            id="kb-copilot-model"
            className={SETTINGS_INPUT_CLASS}
            placeholder="Em branco, o padrão dele"
            value={kb.copilotModel ?? ''}
            onChange={(e) => onChange({ copilotModel: e.target.value })}
          />
        </SettingsField>
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <button type="button" className={SETTINGS_BUTTON_CLASS} disabled={testing} onClick={() => void test()}>
          {testing ? 'Testando…' : 'Testar Copilot CLI'}
        </button>
        {status && (
          <span className="text-xs text-muted-foreground" role="status">
            {status}
          </span>
        )}
      </div>
    </div>
  );
};
