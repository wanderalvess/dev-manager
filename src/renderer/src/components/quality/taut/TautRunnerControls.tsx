import React from 'react';
import { Play, Square, ExternalLink, Sliders } from 'lucide-react';
import { MODULE_TAGS, META_TAGS } from '../../../utils/tautPanelConstants';

interface TautRunnerControlsProps {
  selectedTags: string[];
  onToggleTag: (tag: string) => void;
  effectiveTagsString: string;
  customTagInput: string;
  onCustomTagChange: (value: string) => void;
  customSpecInput: string;
  onCustomSpecChange: (value: string) => void;
  apiUrlMode: 'v39' | 'legacy';
  onApiUrlModeChange: (mode: 'v39' | 'legacy') => void;
  isRunning: boolean;
  projectExists: boolean;
  onRun: () => void;
  onOpenInteractive: () => void;
  onAbort: () => void;
}

export const TautRunnerControls: React.FC<TautRunnerControlsProps> = ({
  selectedTags,
  onToggleTag,
  effectiveTagsString,
  customTagInput,
  onCustomTagChange,
  customSpecInput,
  onCustomSpecChange,
  apiUrlMode,
  onApiUrlModeChange,
  isRunning,
  projectExists,
  onRun,
  onOpenInteractive,
  onAbort
}) => (
  <div className="lg:col-span-5 space-y-4">
    {/* Meta Tags (Esteira, Crítico, Regressão, Contrato) */}
    <div className="p-4 rounded-[14px] bg-card border border-border shadow-xs space-y-2.5">
      <label className="text-xs font-bold text-foreground flex items-center justify-between">
        <span>Filtro de Meta-Tags (@cypress/grep)</span>
        <span className="text-2xs text-muted-foreground font-normal">Clique para alternar</span>
      </label>

      <div className="flex flex-wrap gap-1.5">
        {META_TAGS.map((meta) => {
          const isSelected = selectedTags.includes(meta.id);
          return (
            <button
              key={meta.id}
              type="button"
              onClick={() => onToggleTag(meta.id)}
              className={`px-2.5 py-1 rounded-lg text-xs font-mono font-semibold transition cursor-pointer border ${
                isSelected
                  ? `${meta.color} font-bold ring-1 ring-primary/40`
                  : 'bg-muted/40 text-muted-foreground border-border/50 hover:bg-muted hover:text-foreground'
              }`}
            >
              {isSelected ? `✓ ${meta.label}` : meta.label}
            </button>
          );
        })}
      </div>
    </div>

    {/* Módulos do WinThor */}
    <div className="p-4 rounded-[14px] bg-card border border-border shadow-xs space-y-2.5">
      <label className="text-xs font-bold text-foreground flex items-center justify-between">
        <span>Módulos de Negócio (Serviços WTA)</span>
        <span className="text-2xs text-muted-foreground font-normal">Selecione para focar</span>
      </label>

      <div className="flex flex-wrap gap-1.5 max-h-48 overflow-y-auto pr-1">
        {MODULE_TAGS.map((mod) => {
          const isSelected = selectedTags.includes(mod.id);
          return (
            <button
              key={mod.id}
              type="button"
              onClick={() => onToggleTag(mod.id)}
              className={`px-2 py-1 rounded-lg text-2xs font-medium transition cursor-pointer border ${
                isSelected
                  ? 'bg-primary text-primary-foreground font-bold border-primary shadow-2xs'
                  : 'bg-muted/40 text-muted-foreground border-border/50 hover:bg-muted hover:text-foreground'
              }`}
              title={`Tag: ${mod.id} (${mod.group})`}
            >
              {mod.label}
            </button>
          );
        })}
      </div>
    </div>

    {/* Parâmetros Avançados de Execução */}
    <div className="p-4 rounded-[14px] bg-card border border-border shadow-xs space-y-3">
      <div className="text-xs font-bold text-foreground flex items-center gap-1.5">
        <Sliders className="w-3.5 h-3.5 text-muted-foreground" />
        <span>Parâmetros de Execução</span>
      </div>

      <div className="space-y-2 text-xs">
        <div>
          <label htmlFor="taut-custom-tags" className="text-2xs text-muted-foreground">Outras tags, separadas por vírgula (opcional):</label>
          <input
            id="taut-custom-tags"
            type="text"
            value={customTagInput}
            onChange={(e) => onCustomTagChange(e.target.value)}
            placeholder="ex: critico,winthor-pedido-venda,-develop"
            className="w-full px-2.5 py-2.5 rounded-[10px] bg-background border border-input text-foreground font-mono text-sm focus:outline-hidden focus:ring-2 focus:ring-ring mt-1"
          />
          <p className="mt-1 text-2xs text-muted-foreground">
            Filtro usado na execução: {effectiveTagsString ? <span className="font-mono text-foreground break-all">{effectiveTagsString}</span> : 'todas as tags'}
          </p>
        </div>

        <div>
          <label className="text-2xs text-muted-foreground">Filtro de Arquivo Spec (Opcional):</label>
          <input
            type="text"
            value={customSpecInput}
            onChange={(e) => onCustomSpecChange(e.target.value)}
            placeholder="cypress/e2e/api/Pedido/**/*"
            className="w-full px-2.5 py-2.5 rounded-[10px] bg-background border border-input text-foreground font-mono text-sm focus:outline-hidden focus:ring-2 focus:ring-ring mt-1"
          />
        </div>

        <div className="flex items-center justify-between pt-1">
          <span className="text-2xs text-muted-foreground">Modo de URL (API_URL_MODE):</span>
          <div className="flex items-center space-x-1">
            <button
              type="button"
              onClick={() => onApiUrlModeChange('v39')}
              className={`px-2.5 py-1 rounded text-xs font-bold transition cursor-pointer ${
                apiUrlMode === 'v39'
                  ? 'bg-primary text-primary-foreground'
                  : 'bg-muted text-muted-foreground'
              }`}
            >
              v39 (Atual)
            </button>
            <button
              type="button"
              onClick={() => onApiUrlModeChange('legacy')}
              className={`px-2.5 py-1 rounded text-xs font-bold transition cursor-pointer ${
                apiUrlMode === 'legacy'
                  ? 'bg-primary text-primary-foreground'
                  : 'bg-muted text-muted-foreground'
              }`}
            >
              legacy
            </button>
          </div>
        </div>
      </div>

      {/* Botões de Ação */}
      <div className="flex flex-col sm:flex-row items-center gap-2 pt-2 border-t border-border/60">
        <button
          type="button"
          onClick={onRun}
          disabled={isRunning || !projectExists}
          className="w-full h-10 px-4 rounded-[10px] bg-primary hover:bg-primary/90 text-primary-foreground font-medium text-sm transition-colors cursor-pointer flex items-center justify-center space-x-2 disabled:opacity-50"
        >
          <Play className={`w-3.5 h-3.5 ${isRunning ? 'animate-spin' : ''}`} />
          <span>{isRunning ? 'Executando...' : 'Rodar Headless'}</span>
        </button>

        <button
          type="button"
          onClick={onOpenInteractive}
          disabled={isRunning || !projectExists}
          className="w-full sm:w-auto h-10 px-3 rounded-[10px] bg-card hover:bg-muted text-foreground border border-border text-sm font-medium transition-colors cursor-pointer flex items-center justify-center space-x-1.5 whitespace-nowrap disabled:opacity-50"
          title="Abre o Cypress Runner Interativo com navegador (cy:open)"
        >
          <ExternalLink className="w-3.5 h-3.5 text-muted-foreground" />
          <span>Abrir cy:open</span>
        </button>

        {isRunning && (
          <button
            type="button"
            onClick={onAbort}
            className="w-full sm:w-auto h-10 px-4 rounded-[10px] bg-destructive hover:bg-destructive/90 text-destructive-foreground font-medium text-sm transition-colors cursor-pointer flex items-center justify-center space-x-1.5"
            title="Interromper execução do processo Cypress"
          >
            <Square className="w-3.5 h-3.5 fill-current" />
            <span>Parar</span>
          </button>
        )}
      </div>
    </div>
  </div>
);
