import React, { useMemo, useState } from 'react';
import { Modal } from '../ui/Modal';
import { UI_BUTTON_CLASS, UI_PRIMARY_BUTTON_CLASS } from '../ui/LoadState';
import { Copy, Check, ArrowDownToLine } from 'lucide-react';
import { showToast } from '../ToastHost';
import { HttpRequestItem } from '../../../../shared/types';
import { generateCurlCommand, parseCurlCommand } from '../../utils/curlUtils';
import { useCopyToClipboard } from '../../hooks/useCopyToClipboard';

interface HttpCurlModalProps {
  onClose: () => void;
  currentRequest: HttpRequestItem;
  envVars: Record<string, string>;
  activeToken?: string;
  /** Devolve `false` quando a pessoa preferiu manter a requisição como estava. */
  onImport: (parsedRequest: Partial<HttpRequestItem>) => Promise<boolean>;
}

type CurlMode = 'export' | 'import';

const MODES: Array<{ id: CurlMode; label: string }> = [
  { id: 'export', label: 'Copiar' },
  { id: 'import', label: 'Importar' }
];

const TEXTAREA =
  'w-full p-3 font-mono text-xs bg-background border border-input rounded-lg text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring leading-relaxed resize-none';

/** Leva a requisição aberta para o terminal ou preenche ela com um comando cURL. Montado só enquanto aberto. */
export const HttpCurlModal: React.FC<HttpCurlModalProps> = ({ onClose, currentRequest, envVars, activeToken, onImport }) => {
  const [mode, setMode] = useState<CurlMode>('export');
  const [pasted, setPasted] = useState('');
  const [error, setError] = useState<string | null>(null);
  const { copy, copiedKey } = useCopyToClipboard();
  const command = useMemo(() => generateCurlCommand(currentRequest, envVars, activeToken), [currentRequest, envVars, activeToken]);

  const handleImport = async () => {
    const parsed = parseCurlCommand(pasted);
    if (!parsed) {
      setError('Não foi possível ler o comando. Ele precisa começar com "curl" e ter uma URL http ou https.');
      return;
    }
    if (!(await onImport(parsed))) return;
    showToast('Requisição preenchida com o cURL.', 'success');
    onClose();
  };

  return (
    <Modal open onClose={onClose} title="cURL" size="lg" closeOnBackdrop={mode === 'export'}>
      <div className="space-y-4 text-xs">
        <div role="tablist" aria-label="Copiar ou importar cURL" className="inline-flex rounded-lg border border-border p-0.5">
          {MODES.map((item) => (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={mode === item.id}
              onClick={() => setMode(item.id)}
              className={`rounded-md px-3 py-1 text-xs font-semibold transition-colors cursor-pointer ${mode === item.id ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:text-foreground'}`}
            >
              {item.label}
            </button>
          ))}
        </div>

        <p className="text-muted-foreground">
          {mode === 'export'
            ? 'A requisição aberta, com as variáveis e o token do ambiente já preenchidos.'
            : 'Cole um cURL do Postman, do Insomnia ou do navegador. Ele substitui o que está na requisição aberta.'}
        </p>

        {error && mode === 'import' && (
          <div role="alert" className="p-2.5 rounded-lg bg-danger/10 border border-danger/30 text-danger font-medium">
            {error}
          </div>
        )}

        {mode === 'export' ? (
          <textarea value={command} readOnly rows={8} aria-label="Comando cURL" className={TEXTAREA} />
        ) : (
          <textarea
            autoFocus
            value={pasted}
            onChange={(e) => {
              setPasted(e.target.value);
              setError(null);
            }}
            rows={8}
            aria-label="Comando cURL a importar"
            placeholder='curl -X POST "http://localhost:8181/winthor/..." -H "Content-Type: application/json" -d "..."'
            spellCheck={false}
            className={TEXTAREA}
          />
        )}

        <div className="flex items-center justify-end gap-2 pt-2 border-t border-border">
          <button type="button" onClick={onClose} className={UI_BUTTON_CLASS}>
            Fechar
          </button>
          {mode === 'export' ? (
            <button type="button" onClick={() => void copy(command)} className={UI_PRIMARY_BUTTON_CLASS}>
              {copiedKey ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
              {copiedKey ? 'Copiado' : 'Copiar cURL'}
            </button>
          ) : (
            <button type="button" onClick={() => void handleImport()} disabled={!pasted.trim()} className={UI_PRIMARY_BUTTON_CLASS}>
              <ArrowDownToLine className="w-3.5 h-3.5" />
              Preencher requisição
            </button>
          )}
        </div>
      </div>
    </Modal>
  );
};
