import React from 'react';
import type { TabActivityKind } from '../../../utils/tabActivity';

const STYLE: Record<TabActivityKind, string> = {
  recording: 'bg-destructive animate-pulse',
  running: 'bg-primary animate-pulse',
  unsaved: 'bg-warning'
};

export const TabActivityDot: React.FC<{ activity: { kind: TabActivityKind; label: string } }> = ({ activity }) => (
  <span role="img" aria-label={activity.label} title={activity.label} className={`w-2 h-2 shrink-0 rounded-full ${STYLE[activity.kind]}`} />
);
