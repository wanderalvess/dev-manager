import React from 'react';
import { ArrowDownToLine, Check, Copy, Download, Eraser, Pause, Play, WrapText } from 'lucide-react';
import { IconButton } from '../ui/IconButton';

interface LogsConsoleControlsProps {
  isPaused: boolean;
  /** Linhas que chegaram em pausa e entram ao retomar. */
  pendingCount: number;
  isAutoScroll: boolean;
  wordWrap: boolean;
  copyFeedback: string | null;
  onTogglePause: () => void;
  onToggleAutoScroll: () => void;
  onToggleWrap: () => void;
  onClearScreen: () => void;
  onCopyFiltered: () => void;
  onExport: () => void;
}

const ICON = 'w-3.5 h-3.5';
const PRESSED = 'bg-primary/15! text-primary! border-primary/40!';

export const LogsConsoleControls: React.FC<LogsConsoleControlsProps> = ({
  isPaused,
  pendingCount,
  isAutoScroll,
  wordWrap,
  copyFeedback,
  onTogglePause,
  onToggleAutoScroll,
  onToggleWrap,
  onClearScreen,
  onCopyFiltered,
  onExport
}) => (
  <div className="flex items-center gap-1.5">
    <button
      type="button"
      onClick={onTogglePause}
      title={isPaused ? 'Mostrar as linhas que chegaram e voltar ao vivo' : 'Parar a tela para ler; o que chegar fica guardado'}
      className={`h-7 px-2.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 border transition-colors cursor-pointer whitespace-nowrap ${
        isPaused
          ? 'bg-warning/15 text-warning border-warning/40 hover:bg-warning/25'
          : 'bg-card text-foreground border-border hover:bg-muted'
      }`}
    >
      {isPaused ? <Play className={ICON} aria-hidden="true" /> : <Pause className={ICON} aria-hidden="true" />}
      {isPaused ? `Retomar${pendingCount > 0 ? ` (${pendingCount} ${pendingCount === 1 ? 'nova' : 'novas'})` : ''}` : 'Pausar'}
    </button>
    <IconButton
      size="sm"
      label="Acompanhar o fim do log"
      aria-pressed={isAutoScroll}
      className={isAutoScroll ? PRESSED : ''}
      icon={<ArrowDownToLine className={ICON} />}
      onClick={onToggleAutoScroll}
    />
    <IconButton
      size="sm"
      label="Quebrar linhas longas"
      aria-pressed={wordWrap}
      className={wordWrap ? PRESSED : ''}
      icon={<WrapText className={ICON} />}
      onClick={onToggleWrap}
    />
    <IconButton
      size="sm"
      label="Limpar a tela"
      title="Limpar a tela (Ctrl+L). O arquivo não muda."
      icon={<Eraser className={ICON} />}
      onClick={onClearScreen}
    />
    <span data-tour="acoes-limpar-exportar" className="flex items-center gap-1.5">
      <IconButton
        size="sm"
        label="Copiar as linhas exibidas"
        icon={copyFeedback === 'all' ? <Check className={`${ICON} text-success`} /> : <Copy className={ICON} />}
        onClick={onCopyFiltered}
      />
      <IconButton size="sm" label="Baixar as linhas exibidas em .txt" icon={<Download className={ICON} />} onClick={onExport} />
    </span>
  </div>
);
