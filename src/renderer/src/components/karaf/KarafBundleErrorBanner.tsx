import React from 'react';
import { AlertTriangle, X } from 'lucide-react';

interface KarafBundleErrorBannerProps {
  message: string;
  onDismiss: () => void;
}

export const KarafBundleErrorBanner: React.FC<KarafBundleErrorBannerProps> = ({ message, onDismiss }) => (
  <div role="alert" className="bg-danger/10 border-b border-danger/30 py-2.5 px-6 text-xs text-danger flex items-start gap-2 shrink-0">
    <AlertTriangle className="w-4 h-4 shrink-0" />
    <p className="flex-1 min-w-0 max-h-28 overflow-y-auto whitespace-pre-wrap break-words select-text">{message.trim()}</p>
    <button
      type="button"
      onClick={onDismiss}
      className="p-0.5 rounded text-muted-foreground hover:text-foreground cursor-pointer shrink-0"
      title="Dispensar"
      aria-label="Dispensar o erro"
    >
      <X className="w-3.5 h-3.5" />
    </button>
  </div>
);
