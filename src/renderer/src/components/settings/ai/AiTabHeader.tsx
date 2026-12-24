import React from 'react';
import { Bot, AlertTriangle, Plus } from 'lucide-react';
import { LlmProviderConfig } from '../../../../../shared/types';
import { llmProviderNeedsKey } from '../../../utils/aiTabUtils';

interface AiTabHeaderProps {
  activeProvider: LlmProviderConfig | undefined;
  onNewProvider: () => void;
}

export const AiTabHeader: React.FC<AiTabHeaderProps> = ({ activeProvider, onNewProvider }) => (
  <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-border/60">
    <div className="space-y-1">
      <div className="flex items-center gap-2.5">
        <h3 className="text-sm font-semibold text-foreground flex items-center gap-2">
          <Bot className="w-5 h-5 text-primary" />
          Motores de IA
        </h3>
        {activeProvider && llmProviderNeedsKey(activeProvider) ? (
          <span className="px-2.5 py-0.5 rounded-full bg-warning/10 text-warning font-mono text-2xs font-bold flex items-center gap-1.5">
            <AlertTriangle className="w-3 h-3" />
            Sem chave · {activeProvider.name} ({activeProvider.model})
          </span>
        ) : activeProvider ? (
          <span className="px-2.5 py-0.5 rounded-full bg-success/10 text-success font-mono text-2xs font-bold flex items-center gap-1.5">
            <span className="w-1.5 h-1.5 rounded-full bg-success" />
            Em uso · {activeProvider.name} ({activeProvider.model})
          </span>
        ) : (
          <span className="px-2.5 py-0.5 rounded-full bg-warning/10 text-warning font-mono text-2xs font-bold flex items-center gap-1.5">
            <AlertTriangle className="w-3 h-3" />
            Nenhum motor em uso
          </span>
        )}
      </div>
      <p className="text-xs text-muted-foreground max-w-2xl">
        Use a sua própria chave da OpenAI, Gemini, Claude ou OpenRouter, ou o Ollama neste PC. As chaves ficam só aqui.
      </p>
    </div>
    <button
      type="button"
      onClick={onNewProvider}
      className="px-3.5 py-2 bg-primary hover:bg-primary/90 text-primary-foreground text-xs font-bold rounded-xl shadow-md flex items-center gap-1.5 transition-all cursor-pointer active:scale-95"
    >
      <Plus className="w-4 h-4" />
      Novo motor
    </button>
  </div>
);
