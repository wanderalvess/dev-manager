import React from 'react';
import type { LucideIcon } from 'lucide-react';

export interface UnderlineTab<T extends string> {
  id: T;
  label: string;
  icon?: LucideIcon;
  badge?: React.ReactNode;
  title?: string;
}

interface UnderlineTabsProps<T extends string> {
  tabs: readonly UnderlineTab<T>[];
  active: T;
  onChange: (id: T) => void;
  ariaLabel: string;
}

/** Abas sublinhadas para a propriedade `tabs` do PageHeader. */
export function UnderlineTabs<T extends string>({ tabs, active, onChange, ariaLabel }: UnderlineTabsProps<T>) {
  return (
    <div role="tablist" aria-label={ariaLabel} className="flex items-center gap-5 overflow-x-auto overflow-y-hidden">
      {tabs.map(({ id, label, icon: Icon, badge, title }) => {
        const selected = id === active;
        return (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={selected}
            title={title}
            onClick={() => onChange(id)}
            className={`h-10 text-sm whitespace-nowrap transition-colors flex items-center gap-2 cursor-pointer border-b-2 ${
              selected ? 'text-foreground font-medium border-primary' : 'text-muted-foreground hover:text-foreground border-transparent'
            }`}
          >
            {Icon && <Icon className="w-3.5 h-3.5" aria-hidden="true" />}
            {label}
            {badge}
          </button>
        );
      })}
    </div>
  );
}
