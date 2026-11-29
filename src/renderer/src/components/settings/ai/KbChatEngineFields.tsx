import React, { useState } from 'react';
import { Terminal } from 'lucide-react';
import type { KnowledgeBaseSettings } from '../../../../../shared/knowledgeBaseTypes';
import { friendlyKbError } from '../../../utils/knowledgeBaseView';
import { SETTINGS_GHOST_BUTTON_CLASS, SETTINGS_INPUT_CLASS } from '../SettingsCard';

interface KbChatEngineFieldsProps {
  kb: KnowledgeBaseSettings;
  onChange: (patch: Partial<KnowledgeBaseSettings>) => void;
}

/** Escolha de quem escreve a resposta do chat: o motor de IA do Hub ou o GitHub Copilot CLI (licença já autorizada). */
export const KbChatEngineFields: React.FC<KbChatEngineFieldsProps> = ({ kb, onChange }) => {
  const [testing, setTesting] = useState(false);
  const [status, setStatus] = useState('');
  const engine = kb.chatEngine ?? 'llm';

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
    <div className="space-y-2 rounded-lg border border-border p-3">
      <label className="space-y-1 text-xs text-muted-foreground block">
        Quem escreve a resposta do chat
        <select
          className={SETTINGS_INPUT_CLASS}
          value={engine}
          onChange={(e) => onChange({ chatEngine: e.target.value as 'llm' | 'copilot-cli' })}
        >
          <option value="llm">Motor de IA configurado no Hub (chave própria)</option>
          <option value="copilot-cli">GitHub Copilot CLI (usa a sua licença do Copilot)</option>
        </select>
      </label>

      {engine === 'copilot-cli' && (
        <>
          <p className="text-2xs text-muted-foreground">
            Instale com <code>npm install -g @github/copilot</code> e rode <code>copilot login</code> uma vez no terminal. O Hub chama o
            Copilot só para escrever texto: as ferramentas do agente (terminal, arquivos, web) ficam desligadas, e nenhuma chave é guardada
            aqui. Os trechos da base são enviados ao Copilot.
          </p>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <label className="space-y-1 text-xs text-muted-foreground">
              Caminho do Copilot CLI (opcional)
              <input
                className={SETTINGS_INPUT_CLASS}
                placeholder="Vazio: usa o copilot do PATH"
                value={kb.copilotCommand ?? ''}
                onChange={(e) => onChange({ copilotCommand: e.target.value })}
              />
            </label>
            <label className="space-y-1 text-xs text-muted-foreground">
              Modelo (opcional)
              <input
                className={SETTINGS_INPUT_CLASS}
                placeholder="Vazio: o padrão do Copilot"
                value={kb.copilotModel ?? ''}
                onChange={(e) => onChange({ copilotModel: e.target.value })}
              />
            </label>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button type="button" className={SETTINGS_GHOST_BUTTON_CLASS} disabled={testing} onClick={() => void test()}>
              <Terminal size={14} /> Testar Copilot CLI
            </button>
            {status && (
              <span className="text-xs text-muted-foreground" role="status">
                {status}
              </span>
            )}
          </div>
        </>
      )}
    </div>
  );
};
