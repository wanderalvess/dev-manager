import React, { useState } from 'react';
import { Send, Save, RefreshCw, ChevronDown, Terminal } from 'lucide-react';
import { HttpMethod } from '../../../../shared/types';
import { HttpBadge } from './HttpBadge';

interface HttpRequestBarProps {
  name: string;
  setName: (name: string) => void;
  /** Coleção onde a requisição está salva; ausente enquanto é um rascunho. */
  collectionName?: string;
  method: HttpMethod;
  setMethod: (method: HttpMethod) => void;
  url: string;
  setUrl: (url: string) => void;
  onSend: () => void;
  onSave?: () => void;
  onOpenCurlModal?: (mode: 'export' | 'import') => void;
  isLoading: boolean;
  /** Linha abaixo da URL (endereço resolvido e variáveis sem valor). */
  children?: React.ReactNode;
}

const METHODS: HttpMethod[] = ['GET', 'POST', 'PUT', 'DELETE', 'PATCH', 'HEAD', 'OPTIONS'];
const SECONDARY_BUTTON =
  'flex items-center gap-1.5 px-2.5 h-8 bg-card hover:bg-muted text-foreground text-[13px] font-medium rounded-lg border border-border transition-colors cursor-pointer';

export const HttpRequestBar: React.FC<HttpRequestBarProps> = ({
  name,
  setName,
  collectionName,
  method,
  setMethod,
  url,
  setUrl,
  onSend,
  onSave,
  onOpenCurlModal,
  isLoading,
  children
}) => {
  const [isMethodOpen, setIsMethodOpen] = useState(false);

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      onSend();
    }
  };

  return (
    <div className="px-4 pt-3 pb-3.5 bg-card border-b border-border">
      {/* Identificação: coleção / nome, com as ações secundárias à direita */}
      <div className="flex items-center gap-2 mb-2.5">
        <div className="flex-1 min-w-0 flex items-center gap-1.5 text-[13px]">
          <span className="shrink-0 max-w-[40%] truncate text-muted-foreground">{collectionName || 'Rascunho'}</span>
          <span className="text-muted-foreground/60">/</span>
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Nome da requisição"
            aria-label="Nome da requisição"
            className="flex-1 min-w-0 h-8 px-2 -ml-0.5 bg-transparent border border-transparent rounded-md font-semibold text-foreground hover:border-border focus:border-input focus:bg-background focus:outline-none focus:ring-2 focus:ring-ring"
          />
        </div>

        {onOpenCurlModal && (
          <button
            type="button"
            onClick={() => onOpenCurlModal('export')}
            title="Copiar ou importar como comando cURL"
            className={SECONDARY_BUTTON}
          >
            <Terminal className="w-3.5 h-3.5 text-muted-foreground" />
            <span>cURL</span>
          </button>
        )}
        {onSave && (
          <button type="button" onClick={onSave} title="Salvar a requisição na coleção" className={SECONDARY_BUTTON}>
            <Save className="w-3.5 h-3.5 text-muted-foreground" />
            <span>Salvar</span>
          </button>
        )}
      </div>

      {/* Método + URL + Enviar */}
      <div className="flex items-center gap-2">
        <div className="flex-1 min-w-0 flex">
          <div className="relative">
            <button
              type="button"
              onClick={() => setIsMethodOpen(!isMethodOpen)}
              aria-label={`Método HTTP: ${method}`}
              className="flex items-center gap-1.5 px-3 h-10 bg-background border border-input border-r-0 rounded-l-[10px] hover:bg-muted/50 transition-colors focus:outline-none focus:ring-2 focus:ring-ring"
            >
              <HttpBadge method={method} size="md" />
              <ChevronDown className="w-3.5 h-3.5 text-muted-foreground" />
            </button>

            {isMethodOpen && (
              <>
                <div className="fixed inset-0 z-40" onClick={() => setIsMethodOpen(false)} />
                <div className="absolute top-full left-0 mt-1 w-36 bg-popover border border-border rounded-lg shadow-xl py-1 z-50">
                  {METHODS.map((m) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => {
                        setMethod(m);
                        setIsMethodOpen(false);
                      }}
                      className={`w-full flex items-center px-3 py-1.5 text-xs text-left hover:bg-muted/60 transition-colors ${
                        m === method ? 'bg-muted/40' : ''
                      }`}
                    >
                      <HttpBadge method={m} size="sm" />
                    </button>
                  ))}
                </div>
              </>
            )}
          </div>

          <input
            type="text"
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="http://{{host}}:{{port}}/winthor/autenticacao/v1/login"
            spellCheck={false}
            aria-label="URL da requisição"
            className="flex-1 min-w-0 px-3 h-10 bg-background border border-input rounded-r-[10px] font-mono text-[13px] text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring"
          />
        </div>

        <button
          type="button"
          onClick={onSend}
          disabled={isLoading}
          title="Enviar requisição (Enter na URL)"
          className="flex items-center gap-2 px-5 h-10 bg-primary text-primary-foreground font-medium text-sm rounded-[10px] hover:bg-primary/90 disabled:opacity-50 transition-colors focus:outline-none focus:ring-2 focus:ring-ring"
        >
          {isLoading ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <Send className="w-3.5 h-3.5" />}
          <span>{isLoading ? 'Enviando...' : 'Enviar'}</span>
        </button>
      </div>

      {children}
    </div>
  );
};
