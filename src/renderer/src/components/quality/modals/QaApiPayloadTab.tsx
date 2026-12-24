import React, { useState, useEffect, useId } from 'react';
import { Send, RefreshCw, AlertCircle, CheckCircle2 } from 'lucide-react';
import { api } from '../../../services/apiBridge';
import { errorText } from '../../../utils/issueRunView';
import { parseStoredApiPayloadConfig, serializeApiPayloadConfig } from '../../../utils/qaPayloadHeaders';
import { UI_PRIMARY_BUTTON_CLASS } from '../../ui/LoadState';

interface QaApiPayloadTabProps {
  /** `failed`: a resposta é de erro; dá para ver, mas ela não vale como payload conferido. */
  onPayloadLoaded: (rawJson: string, failed: boolean) => void;
}

const STORAGE_KEY = 'dev-manager:qa-api-payload-config';
const DEFAULT_HEADERS = '{\n  "Authorization": "Bearer "\n}';

const LABEL = 'block text-xs font-semibold text-muted-foreground mb-1';
const FIELD =
  'w-full bg-background border border-input rounded-lg px-3 py-1.5 font-mono text-xs text-foreground focus:outline-hidden focus:ring-2 focus:ring-ring';

export const QaApiPayloadTab: React.FC<QaApiPayloadTabProps> = ({ onPayloadLoaded }) => {
  const id = useId();
  const [method, setMethod] = useState<'GET' | 'POST'>('GET');
  const [url, setUrl] = useState<string>('');
  const [headersText, setHeadersText] = useState<string>(DEFAULT_HEADERS);
  const [bodyText, setBodyText] = useState<string>('');
  const [jsonPath, setJsonPath] = useState<string>('');
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [statusInfo, setStatusInfo] = useState<{
    code?: number;
    durationMs?: number;
    error?: string;
  } | null>(null);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return;
      const saved = parseStoredApiPayloadConfig(raw);
      // Regrava já limpo: versões anteriores guardavam o token junto
      if (!saved) {
        localStorage.removeItem(STORAGE_KEY);
        return;
      }
      localStorage.setItem(STORAGE_KEY, serializeApiPayloadConfig(saved));
      setUrl(saved.url);
      setMethod(saved.method);
      if (saved.headersText) setHeadersText(saved.headersText);
      setJsonPath(saved.jsonPath);
    } catch {
      // Sem armazenamento local: os campos só não são lembrados
    }
  }, []);

  const handleFetch = async () => {
    let parsedHeaders: Record<string, string> | undefined;
    if (headersText.trim()) {
      try {
        parsedHeaders = JSON.parse(headersText);
      } catch {
        setStatusInfo({ error: 'Os cabeçalhos não são um JSON válido.' });
        return;
      }
    }

    setIsLoading(true);
    setStatusInfo(null);
    onPayloadLoaded('', false);

    try {
      localStorage.setItem(STORAGE_KEY, serializeApiPayloadConfig({ url: url.trim(), method, headersText, jsonPath: jsonPath.trim() }));
    } catch {
      // Sem armazenamento local: os campos só não são lembrados
    }

    try {
      const res = await api.qaFetchApiPayload({
        url: url.trim(),
        method,
        headers: parsedHeaders,
        body: method === 'POST' ? bodyText : undefined,
        jsonPath: jsonPath.trim() || undefined
      });

      if (!res.success) {
        setStatusInfo({ code: res.statusCode, durationMs: res.durationMs, error: res.error || 'A API não devolveu o payload.' });
        if (res.rawJson) onPayloadLoaded(res.rawJson, true);
        return;
      }

      setStatusInfo({ code: res.statusCode, durationMs: res.durationMs });
      onPayloadLoaded(res.extractedJson || res.rawJson || '', false);
    } catch (err) {
      setStatusInfo({ error: errorText(err) });
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="flex-1 flex flex-col p-4 space-y-3.5 overflow-y-auto text-xs">
      <div>
        <label htmlFor={`${id}-url`} className={LABEL}>Endereço da API</label>
        <div className="flex items-center gap-2">
          <select
            value={method}
            onChange={(e) => setMethod(e.target.value as 'GET' | 'POST')}
            aria-label="Método"
            className="bg-background border border-input rounded-lg px-2 h-9 font-mono text-xs text-foreground focus:outline-hidden focus:ring-2 focus:ring-ring cursor-pointer shrink-0"
          >
            <option value="GET">GET</option>
            <option value="POST">POST</option>
          </select>
          <input
            id={`${id}-url`}
            type="text"
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            placeholder="http://localhost:8080/api/v1/pedidos/12345"
            className={`${FIELD} h-9 min-w-0`}
          />
          <button type="button" onClick={handleFetch} disabled={isLoading || !url.trim()} className={`${UI_PRIMARY_BUTTON_CLASS} shrink-0`}>
            {isLoading ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <Send className="w-3.5 h-3.5" />}
            {isLoading ? 'Consultando...' : 'Consultar'}
          </button>
        </div>
      </div>

      <div>
        <label htmlFor={`${id}-path`} className={LABEL}>Caminho no JSON (vazio usa toda a resposta)</label>
        <input
          id={`${id}-path`}
          type="text"
          value={jsonPath}
          onChange={(e) => setJsonPath(e.target.value)}
          placeholder="Ex.: data.pedido ou response.items[0]"
          className={FIELD}
        />
      </div>

      <div>
        <label htmlFor={`${id}-headers`} className={LABEL}>Cabeçalhos (JSON)</label>
        <textarea
          id={`${id}-headers`}
          value={headersText}
          onChange={(e) => setHeadersText(e.target.value)}
          rows={3}
          className={`${FIELD} resize-none`}
        />
        <p className="mt-1 text-2xs text-muted-foreground">Token, cookie e chave de API não ficam guardados: informe de novo ao reabrir.</p>
      </div>

      {method === 'POST' && (
        <div>
          <label htmlFor={`${id}-body`} className={LABEL}>Corpo (JSON)</label>
          <textarea
            id={`${id}-body`}
            value={bodyText}
            onChange={(e) => setBodyText(e.target.value)}
            rows={3}
            placeholder='{"codFilial": "1", "data": "2026-10-02"}'
            className={`${FIELD} resize-none`}
          />
        </div>
      )}

      {statusInfo && (
        <div
          role="status"
          className={`p-2.5 rounded-lg text-xs flex items-center justify-between gap-2 ${
            statusInfo.error ? 'bg-danger/10 text-danger' : 'bg-success/10 text-success'
          }`}
        >
          <span className="flex items-center gap-2 min-w-0 break-words">
            {statusInfo.error ? <AlertCircle className="w-4 h-4 shrink-0" /> : <CheckCircle2 className="w-4 h-4 shrink-0" />}
            {statusInfo.error || `Resposta recebida (HTTP ${statusInfo.code}).`}
          </span>
          {statusInfo.durationMs !== undefined && <span className="shrink-0 tabular-nums">{statusInfo.durationMs} ms</span>}
        </div>
      )}
    </div>
  );
};
