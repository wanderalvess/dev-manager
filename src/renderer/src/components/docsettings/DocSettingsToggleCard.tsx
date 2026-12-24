import React from 'react';

interface DocSettingsToggleCardProps {
  icon: React.ReactNode;
  title: string;
  description: string;
  checked: boolean;
  onToggle: (checked: boolean) => Promise<void>;
}

export const DocSettingsToggleCard: React.FC<DocSettingsToggleCardProps> = ({ icon, title, description, checked, onToggle }) => (
  <div className="p-3 rounded-xl border border-border/90 bg-card shadow-2xs flex items-center gap-3">
    <div className="p-1.5 rounded-lg bg-primary/10 text-primary shrink-0">{icon}</div>
    <div className="min-w-0 flex-1">
      <div className="text-xs font-bold text-foreground">{title}</div>
      <p className="text-2xs text-muted-foreground leading-relaxed">{description}</p>
    </div>
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={title}
      onClick={() => void onToggle(!checked)}
      className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-primary/40 ${
        checked ? 'bg-primary' : 'bg-muted-foreground/30'
      }`}
    >
      <span
        className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow-md ring-0 transition duration-200 ease-in-out ${
          checked ? 'translate-x-5' : 'translate-x-0'
        }`}
      />
    </button>
  </div>
);
