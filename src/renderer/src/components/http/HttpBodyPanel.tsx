import React, { useState } from 'react';
import { Check, Copy, Wand2 } from 'lucide-react';
import { HttpBodyMode, HttpRequestBody } from '../../../../shared/types';
import { HttpKeyValueEditor } from './HttpKeyValueEditor';
import { MonacoJsonViewer } from './MonacoJsonViewer';
import { showToast } from '../ToastHost';

interface HttpBodyPanelProps {
  body: HttpRequestBody;
  onChange: (body: HttpRequestBody) => void;
}

const MODES: Array<{ value: HttpBodyMode; label: string }> = [
  { value: 'none', label: 'Nenhum' },
  { value: 'raw-json', label: 'JSON' },
  { value: 'raw-text', label: 'Texto' },
  { value: 'form-urlencoded', label: 'Formulário' }
];

const TOOL_BUTTON =
  'flex items-center gap-1 px-2.5 h-7 text-xs bg-card hover:bg-muted text-foreground rounded-md border border-border transition-colors cursor-pointer';

export const HttpBodyPanel: React.FC<HttpBodyPanelProps> = ({ body, onChange }) => {
  const [copied, setCopied] = useState(false);
  const mode: HttpBodyMode = body?.mode || 'none';

  const handleBeautify = () => {
    try {
      onChange({ ...body, raw: JSON.stringify(JSON.parse(body.raw || ''), null, 2) });
      showToast('JSON formatado.', 'success');
    } catch {
      showToast('JSON inválido. Confira a sintaxe antes de formatar.', 'info');
    }
  };

  const handleCopy = () => {
    if (!body?.raw) return;
    navigator.clipboard.writeText(body.raw);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="flex flex-col h-full overflow-hidden">
      <div className="flex items-center justify-between gap-2 px-3 h-10 shrink-0 border-b border-border bg-card/20">
        <div role="radiogroup" aria-label="Formato do body" className="inline-flex p-0.5 rounded-lg bg-muted/60 border border-border">
          {MODES.map((m) => (
            <button
              key={m.value}
              type="button"
              role="radio"
              aria-checked={mode === m.value}
              onClick={() => onChange({ ...body, mode: m.value })}
              className={`px-3 h-6 text-xs rounded-md transition-colors cursor-pointer ${
                mode === m.value ? 'bg-card text-foreground font-semibold shadow-xs' : 'text-muted-foreground hover:text-foreground'
              }`}
            >
              {m.label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-1.5">
          {mode === 'raw-json' && (
            <button type="button" onClick={handleBeautify} className={TOOL_BUTTON} title="Indenta o JSON">
              <Wand2 className="w-3 h-3 text-primary" />
              <span>Formatar</span>
            </button>
          )}
          {(mode === 'raw-json' || mode === 'raw-text') && body?.raw && (
            <button type="button" onClick={handleCopy} className={TOOL_BUTTON} title="Copiar o body">
              {copied ? <Check className="w-3 h-3 text-success" /> : <Copy className="w-3 h-3 text-muted-foreground" />}
              <span>{copied ? 'Copiado' : 'Copiar'}</span>
            </button>
          )}
        </div>
      </div>

      <div className="flex-1 overflow-hidden">
        {mode === 'none' ? (
          <div className="h-full flex items-center justify-center px-6 text-center text-xs text-muted-foreground">
            Esta requisição não envia body. Escolha JSON para métodos como POST e PUT.
          </div>
        ) : mode === 'form-urlencoded' ? (
          <HttpKeyValueEditor
            items={body.formData || []}
            onChange={(formData) => onChange({ ...body, formData })}
            keyLabel="Campo"
            itemLabel="campo"
            keyPlaceholder="Campo"
            valuePlaceholder="Valor"
          />
        ) : (
          <div className="h-full p-2">
            <MonacoJsonViewer
              value={body.raw || ''}
              onChange={(raw) => onChange({ ...body, raw })}
              language={mode === 'raw-json' ? 'json' : 'plaintext'}
            />
          </div>
        )}
      </div>
    </div>
  );
};
