import React, { useState } from 'react';
import type { AppSettings } from '../../../../../shared/types';
import type { KnowledgeBaseSettings } from '../../../../../shared/knowledgeBaseTypes';
import { formatEmbeddingsProgress, formatImportSummary, friendlyKbError, kbKeyPlaceholder, normalizeKbUrl } from '../../../utils/knowledgeBaseView';
import { showToast } from '../../ToastHost';
import { requestConfirm } from '../../ui/confirmService';
import { Switch } from '../../ui/Switch';
import { SETTINGS_BUTTON_CLASS, SETTINGS_GRID_2, SETTINGS_INPUT_CLASS, SettingsCard, SettingsField } from '../SettingsCard';
import { SavedSecretBadge, SettingsSecretInput } from '../SettingsControls';
import { SettingsPathField } from '../SettingsPathField';
import { KbChatEngineSelect, KbCopilotFields } from './KbChatEngineFields';

interface KnowledgeBaseCardProps {
  settings: AppSettings;
  setSettings: React.Dispatch<React.SetStateAction<AppSettings>>;
}

const EMPTY: KnowledgeBaseSettings = { enabled: false, baseUrl: '', apiKey: '', sourcePath: '' };

/** Conexão com a Base de Conhecimento compartilhada (Agile Space) e importação do prompt-hub. */
export const KnowledgeBaseCard: React.FC<KnowledgeBaseCardProps> = ({ settings, setSettings }) => {
  const kb = settings.knowledgeBase ?? EMPTY;
  const [busy, setBusy] = useState<'test' | 'import' | 'embeddings' | null>(null);
  const [status, setStatus] = useState('');

  const update = (patch: Partial<KnowledgeBaseSettings>) =>
    setSettings((prev) => ({ ...prev, knowledgeBase: { ...(prev.knowledgeBase ?? EMPTY), ...patch } }));

  const pickFolder = async () => {
    const selected = await window.electronAPI?.selectDirectory?.(kb.sourcePath || undefined);
    if (selected) update({ sourcePath: selected });
  };

  const run = async (kind: 'test' | 'import' | 'embeddings') => {
    if (kind === 'embeddings') {
      const current = await window.electronAPI.kbStatus();
      if (!current.embeddingModelReady) {
        const ok = await requestConfirm({
          title: 'Baixar o modelo de embeddings?',
          message:
            'Para calcular os vetores o Hub baixa uma vez o modelo multilíngue paraphrase-multilingual-MiniLM-L12-v2 (cerca de 135 MB, do huggingface.co) para a pasta de dados do app. Depois ele roda offline.',
          tone: 'primary'
        });
        if (!ok) return;
      }
    }
    setBusy(kind);
    setStatus('');
    try {
      if (kind === 'embeddings') {
        const unsubscribe = window.electronAPI.onKbEmbeddingsProgress((p) => setStatus(formatEmbeddingsProgress(p)));
        try {
          const result = await window.electronAPI.kbSyncEmbeddings();
          const text = `Embeddings: ${result.updated} trecho(s) atualizado(s)${result.rejected.length ? `, ${result.rejected.length} recusado(s)` : ''}${result.incomplete ? ' (ainda há pendentes)' : ''}.`;
          setStatus(text);
          showToast(text);
        } finally {
          unsubscribe();
        }
      } else if (kind === 'test') {
        const res = await window.electronAPI.kbSearch({ query: 'api', k: 1 });
        setStatus(`Conectado (busca ${res.mode}).`);
      } else {
        const unsubscribe = window.electronAPI.onKbImportProgress((p) => setStatus(`Enviando ${p.sent}/${p.total}...`));
        try {
          const summary = await window.electronAPI.kbImport();
          const text = formatImportSummary(summary);
          setStatus(text);
          showToast(`Importação concluída: ${text}`);
        } finally {
          unsubscribe();
        }
      }
    } catch (err) {
      setStatus(friendlyKbError(err instanceof Error ? err.message : String(err)));
    } finally {
      setBusy(null);
    }
  };

  return (
    <SettingsCard
      id="field-knowledge-base"
      title="Base de Conhecimento (Agile Space)"
      description={
        <>
          APIs Java, páginas do TDN, prompts e skills em um só lugar. O Hub consulta pelo chat e pelas ferramentas MCP{' '}
          <code className="font-mono">kb_*</code>.
        </>
      }
      actions={
        <span className="flex items-center gap-2 text-[13px] text-foreground">
          Usar a Base de Conhecimento
          <Switch checked={kb.enabled} onChange={(enabled) => update({ enabled })} label="Usar a Base de Conhecimento" />
        </span>
      }
    >
      <div className={SETTINGS_GRID_2}>
        <SettingsField label="Endereço do servidor" htmlFor="kb-url">
          <input
            id="kb-url"
            className={SETTINGS_INPUT_CLASS}
            placeholder="https://servidor-do-agile-space"
            value={kb.baseUrl}
            onChange={(e) => update({ baseUrl: normalizeKbUrl(e.target.value) })}
          />
        </SettingsField>
        <SettingsField
          label="Chave de API"
          htmlFor="kb-key"
          badge={<SavedSecretBadge saved={settings.hasKnowledgeBaseKey} />}
        >
          <SettingsSecretInput
            id="kb-key"
            value={kb.apiKey}
            onChange={(apiKey) => update({ apiKey })}
            saved={settings.hasKnowledgeBaseKey}
            placeholder={kbKeyPlaceholder(false)}
          />
        </SettingsField>
        <SettingsPathField
          inputId="kb-source"
          label="Pasta do prompt-hub"
          value={kb.sourcePath}
          onChange={(sourcePath) => update({ sourcePath })}
          onBrowse={typeof window.electronAPI?.selectDirectory === 'function' ? () => void pickFolder() : undefined}
          placeholder="Onde o repositório foi clonado"
          hint="De onde saem os documentos importados para a base."
        />
        <KbChatEngineSelect kb={kb} onChange={update} />
      </div>

      <KbCopilotFields kb={kb} onChange={update} />

      <div className="border-t border-border pt-4 space-y-2">
        <div className="flex flex-wrap items-center gap-2">
          <button type="button" className={SETTINGS_BUTTON_CLASS} disabled={busy !== null} onClick={() => void run('test')}>
            Testar conexão
          </button>
          <button type="button" className={SETTINGS_BUTTON_CLASS} disabled={busy !== null} onClick={() => void run('import')}>
            Importar prompt-hub
          </button>
          <button type="button" className={SETTINGS_BUTTON_CLASS} disabled={busy !== null} onClick={() => void run('embeddings')}>
            Gerar embeddings
          </button>
          {status && <span className="text-xs text-muted-foreground" role="status">{status}</span>}
        </div>
        <p className="max-w-3xl text-xs leading-relaxed text-muted-foreground">
          Salve as alterações antes. A importação envia documentação de código e do TDN para o servidor acima: confirme que ele está
          autorizado para esse conteúdo.
        </p>
      </div>
    </SettingsCard>
  );
};
