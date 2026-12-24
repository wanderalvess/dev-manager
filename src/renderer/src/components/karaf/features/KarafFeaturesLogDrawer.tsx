import React from 'react';
import { Terminal, Trash2 } from 'lucide-react';
import { LogPre } from '../../ui/LogPre';

interface KarafFeaturesLogDrawerProps {
  logs: string | null;
  onClear: () => void;
}

export const KarafFeaturesLogDrawer: React.FC<KarafFeaturesLogDrawerProps> = ({
  logs,
  onClear
}) => {
  if (!logs) return null;

  return (
    <div className="border-t border-border bg-background text-foreground shrink-0 flex flex-col max-h-48 overflow-hidden animate-in fade-in duration-150">
      <div className="flex items-center justify-between px-4 py-2 border-b border-border bg-muted/40 text-2xs font-mono">
        <div className="flex items-center space-x-2 text-muted-foreground">
          <Terminal className="w-3.5 h-3.5" />
          <span className="font-semibold">Saída do Karaf</span>
        </div>

        <div className="flex items-center space-x-2">
          <button
            type="button"
            onClick={onClear}
            className="text-muted-foreground hover:text-foreground flex items-center space-x-1 cursor-pointer transition-colors"
            title="Limpar saída"
          >
            <Trash2 className="w-3 h-3" />
            <span>Limpar</span>
          </button>
        </div>
      </div>

      <LogPre text={logs} wrap autoScroll className="p-3 overflow-y-auto leading-relaxed" />
    </div>
  );
};
