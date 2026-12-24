import React from 'react';
import { Play, Square, ExternalLink, Loader2 } from 'lucide-react';
import { MODULE_TAGS, META_TAGS } from '../../../utils/tautPanelConstants';
import { UI_BUTTON_CLASS, UI_PRIMARY_BUTTON_CLASS } from '../../ui/LoadState';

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

const LABEL = 'block text-xs font-semibold text-foreground mb-1.5';
const FIELD =
  'w-full px-2.5 h-9 rounded-lg bg-background border border-input text-foreground font-mono text-xs focus:outline-hidden focus:ring-2 focus:ring-ring';

const TagButton: React.FC<{ label: string; selected: boolean; title: string; onClick: () => void }> = ({ label, selected, title, onClick }) => (
  <button
    type="button"
    aria-pressed={selected}
    title={title}
    onClick={onClick}
    className={`px-2.5 h-7 rounded-lg text-xs font-medium transition-colors cursor-pointer border ${
      selected ? 'bg-primary text-primary-foreground border-primary' : 'bg-background text-muted-foreground border-border hover:bg-muted hover:text-foreground'
    }`}
  >
    {label}
  </button>
);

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
  <section aria-label="O que rodar" className="lg:col-span-5 rounded-xl bg-card border border-border p-4 space-y-4 self-start">
    <div>
      <p className={LABEL}>Tags</p>
      <div className="flex flex-wrap gap-1.5">
        {META_TAGS.map((meta) => (
          <TagButton key={meta.id} label={meta.label} title={`Tag ${meta.id}`} selected={selectedTags.includes(meta.id)} onClick={() => onToggleTag(meta.id)} />
        ))}
      </div>
    </div>

    <div>
      <p className={LABEL}>Módulos</p>
      <div className="flex flex-wrap gap-1.5">
        {MODULE_TAGS.map((mod) => (
          <TagButton key={mod.id} label={mod.label} title={`Tag ${mod.id}`} selected={selectedTags.includes(mod.id)} onClick={() => onToggleTag(mod.id)} />
        ))}
      </div>
    </div>

    <div>
      <label htmlFor="taut-custom-tags" className={LABEL}>
        Outras tags, separadas por vírgula
      </label>
      <input
        id="taut-custom-tags"
        type="text"
        value={customTagInput}
        onChange={(e) => onCustomTagChange(e.target.value)}
        placeholder="Ex.: critico,winthor-pedido-venda,-develop"
        className={FIELD}
      />
      <p className="mt-1 text-xs text-muted-foreground">
        Filtro usado: {effectiveTagsString ? <span className="font-mono text-foreground break-all">{effectiveTagsString}</span> : 'todas as tags'}
      </p>
    </div>

    <div>
      <label htmlFor="taut-custom-spec" className={LABEL}>
        Só estes arquivos (opcional)
      </label>
      <input
        id="taut-custom-spec"
        type="text"
        value={customSpecInput}
        onChange={(e) => onCustomSpecChange(e.target.value)}
        placeholder="cypress/e2e/api/Pedido/**/*"
        className={FIELD}
      />
    </div>

    <div>
      <label htmlFor="taut-url-mode" className={LABEL}>
        Endereços da API
      </label>
      <select
        id="taut-url-mode"
        value={apiUrlMode}
        onChange={(e) => onApiUrlModeChange(e.target.value as 'v39' | 'legacy')}
        className={`${FIELD} cursor-pointer`}
      >
        <option value="v39">v39 (atual)</option>
        <option value="legacy">legacy</option>
      </select>
    </div>

    <div className="flex flex-wrap items-center gap-2 pt-3 border-t border-border">
      <button type="button" onClick={onRun} disabled={isRunning || !projectExists} className={UI_PRIMARY_BUTTON_CLASS}>
        {isRunning ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Play className="w-3.5 h-3.5" />}
        {isRunning ? 'Executando...' : 'Rodar sem abrir janela'}
      </button>
      <button
        type="button"
        onClick={onOpenInteractive}
        disabled={isRunning || !projectExists}
        className={UI_BUTTON_CLASS}
        title="Abre a janela do Cypress para escolher os testes por lá. As tags e os arquivos daqui não são usados."
      >
        <ExternalLink className="w-3.5 h-3.5" />
        Abrir Cypress
      </button>
      {isRunning && (
        <button type="button" onClick={onAbort} className={`${UI_BUTTON_CLASS} text-danger`}>
          <Square className="w-3.5 h-3.5 fill-current" />
          Parar
        </button>
      )}
    </div>
  </section>
);
