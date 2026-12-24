import React from 'react';

/** Nome, valor e uma barra proporcional ao maior da lista. */
export const UsageBar: React.FC<{ label: string; value: React.ReactNode; percent: number }> = ({ label, value, percent }) => (
  <div className="space-y-1">
    <div className="flex justify-between gap-3 text-xs">
      <span className="text-foreground">{label}</span>
      <span className="tabular-nums text-muted-foreground">{value}</span>
    </div>
    <div className="h-1 rounded-full bg-muted overflow-hidden" aria-hidden="true">
      <div className="h-full rounded-full bg-primary" style={{ width: `${percent}%` }} />
    </div>
  </div>
);
