import React from 'react';
import type { ChatScope } from '../../hooks/docs/useKbChat';

interface KbChatScopePickerProps {
  scope: ChatScope;
  onScopeChange: (scope: ChatScope) => void;
  sharedReady: boolean;
  /** Fontes dos documentos do usuário (pastas, Git, Confluence, Jira). */
  mineSources: string[];
  mineSource: string | undefined;
  onMineSourceChange: (source: string | undefined) => void;
  onNavigateToSettings?: () => void;
}

const select = 'h-9 rounded-lg border border-border bg-card px-2.5 text-xs text-foreground cursor-pointer';

/** Onde a IA procura: a escolha principal fica sempre à vista, com o filtro dela ao lado. */
export const KbChatScopePicker: React.FC<KbChatScopePickerProps> = ({
  scope,
  onScopeChange,
  sharedReady,
  mineSources,
  mineSource,
  onMineSourceChange,
  onNavigateToSettings
}) => {
  const isMine = scope === 'mine';
  const option = (label: string, active: boolean, disabled: boolean, onClick: () => void) => (
    <button
      type="button"
      aria-pressed={active}
      disabled={disabled}
      onClick={onClick}
      className={`px-3 h-8 rounded-md text-xs font-semibold transition-colors ${
        active ? 'bg-card text-foreground shadow-sm' : 'text-muted-foreground hover:text-foreground'
      } ${disabled ? 'opacity-50 cursor-default' : 'cursor-pointer'}`}
    >
      {label}
    </button>
  );

  return (
    <div className="flex flex-wrap items-center gap-2">
      <span className="text-xs text-muted-foreground">Procurar em</span>
      <div role="group" aria-label="Onde procurar" className="inline-flex rounded-lg border border-border bg-muted/40 p-0.5">
        {option('Meus documentos', isMine, false, () => onScopeChange('mine'))}
        {option('Base compartilhada', !isMine, !sharedReady, () => isMine && onScopeChange('shared'))}
      </div>
      {isMine && mineSources.length > 1 && (
        <select aria-label="Fonte dos meus documentos" value={mineSource ?? ''} onChange={(e) => onMineSourceChange(e.target.value || undefined)} className={select}>
          <option value="">Todas as fontes</option>
          {mineSources.map((s) => (
            <option key={s} value={s}>{s}</option>
          ))}
        </select>
      )}
      {!isMine && (
        <select aria-label="Parte da base compartilhada" value={scope} onChange={(e) => onScopeChange(e.target.value as ChatScope)} className={select}>
          <option value="shared">Código e TDN</option>
          <option value="code">Só código</option>
          <option value="tdn">Só TDN</option>
        </select>
      )}
      {!sharedReady && (
        <span className="text-xs text-muted-foreground">
          A base compartilhada não está conectada.{' '}
          {onNavigateToSettings && (
            <button type="button" onClick={onNavigateToSettings} className="font-semibold text-primary hover:underline cursor-pointer">Conectar</button>
          )}
        </span>
      )}
    </div>
  );
};
