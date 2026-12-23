import React from 'react';

/** Medidas comuns das três áreas da tela Rotinas: lista à esquerda e o item escolhido à direita. */
export const AREA_GRID = 'flex-1 min-h-0 grid grid-cols-[minmax(0,1fr)_340px] min-[1300px]:grid-cols-[minmax(0,1fr)_440px] gap-3';
export const PANEL_CLASS = 'min-h-0 min-w-0 flex flex-col overflow-hidden rounded-xl border border-border bg-card';
export const TOOLBAR_CLASS = 'flex flex-wrap items-center gap-2 border-b border-border px-3 py-2.5 shrink-0';
export const FOOTER_CLASS = 'flex flex-wrap items-center gap-2.5 border-t border-border px-3.5 py-2.5 shrink-0 text-[13px]';
export const DETAIL_CLASS = 'flex-1 min-h-0 overflow-y-auto p-4 space-y-4 text-[13px] text-foreground';
export const LIST_HEAD_CLASS = 'sticky top-0 z-10 bg-card border-b border-border min-h-9 text-xs font-semibold text-muted-foreground';
export const FIELD_CLASS =
  'h-9 rounded-[10px] border border-input bg-card px-3 text-[13px] text-foreground placeholder-muted-foreground focus:outline-hidden focus:ring-2 focus:ring-ring';
export const BUTTON_CLASS =
  'h-9 px-3 rounded-[10px] text-[13px] font-medium inline-flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors disabled:opacity-50 disabled:cursor-not-allowed';
export const SECONDARY_CLASS = `${BUTTON_CLASS} border border-border bg-card hover:bg-muted text-foreground`;
export const PRIMARY_CLASS = `${BUTTON_CLASS} bg-primary text-primary-foreground hover:bg-primary/90`;

export const rowClass = (active: boolean) =>
  `items-center gap-3 px-3.5 py-2 min-h-12 border-b border-border/60 text-[13px] transition-colors ${active ? 'bg-primary/10' : 'hover:bg-muted/50'}`;

interface SegmentedProps<T extends string> {
  label: string;
  value: T;
  options: { id: T; label: string }[];
  onChange: (value: T) => void;
  disabled?: boolean;
}

export function Segmented<T extends string>({ label, value, options, onChange, disabled }: SegmentedProps<T>) {
  return (
    <div role="group" aria-label={label} className="inline-flex rounded-[10px] bg-muted p-0.5">
      {options.map((o) => (
        <button
          key={o.id}
          type="button"
          aria-pressed={value === o.id}
          disabled={disabled}
          onClick={() => onChange(o.id)}
          className={`h-8 px-2.5 rounded-lg text-[13px] whitespace-nowrap cursor-pointer disabled:cursor-not-allowed disabled:opacity-60 ${
            value === o.id ? 'bg-card text-foreground font-semibold shadow-2xs' : 'text-muted-foreground hover:text-foreground'
          }`}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

/** Instalada → vai para, em destaque no detalhe. */
export const VersionJump: React.FC<{ from: string; to: string }> = ({ from, to }) => (
  <div className="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-3 rounded-[10px] border border-border p-3">
    <div className="min-w-0">
      <span className="block text-xs text-muted-foreground">Instalada</span>
      <span className="font-mono text-base font-semibold break-words">{from}</span>
    </div>
    <span className="text-muted-foreground" aria-hidden>→</span>
    <div className="min-w-0">
      <span className="block text-xs text-muted-foreground">Vai para</span>
      <span className="font-mono text-base font-semibold break-words">{to}</span>
    </div>
  </div>
);

export const Note: React.FC<{ tone?: 'muted' | 'warning' | 'danger' | 'success'; children: React.ReactNode; role?: string }> = ({ tone = 'muted', children, role }) => {
  const tones = { muted: 'bg-muted', warning: 'bg-warning/10', danger: 'bg-danger/10', success: 'bg-success/10' };
  return (
    <div role={role} className={`rounded-[10px] px-3 py-2 text-[13px] text-foreground break-words ${tones[tone]}`}>
      {children}
    </div>
  );
};

export const EmptyState: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <div className="px-6 py-10 text-center text-[13px] text-muted-foreground space-y-3">{children}</div>
);
