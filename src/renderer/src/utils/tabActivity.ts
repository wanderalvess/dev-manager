/** O que está acontecendo numa página aberta, para a aba dela avisar mesmo com outra tela na frente. */
export type TabActivityKind = 'recording' | 'running' | 'unsaved';

export interface TabActivity {
  tab: string;
  kind: TabActivityKind;
  label: string;
}

/** Ordem de importância quando a mesma página tem mais de um aviso. */
const PRIORITY: readonly TabActivityKind[] = ['recording', 'running', 'unsaved'];

export interface TabActivityStore {
  /** `source` identifica quem avisa (uma página pode ter vários); `null` retira o aviso. */
  set: (source: string, activity: TabActivity | null) => void;
  get: () => readonly TabActivity[];
  subscribe: (listener: () => void) => () => void;
}

export function createTabActivityStore(): TabActivityStore {
  const bySource = new Map<string, TabActivity>();
  const listeners = new Set<() => void>();
  let snapshot: readonly TabActivity[] = [];

  return {
    set(source, activity) {
      const current = bySource.get(source);
      if (!activity && !current) return;
      if (activity && current && current.tab === activity.tab && current.kind === activity.kind && current.label === activity.label) return;
      if (activity) bySource.set(source, activity);
      else bySource.delete(source);
      snapshot = [...bySource.values()];
      listeners.forEach((listener) => listener());
    },
    get: () => snapshot,
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    }
  };
}

/** O aviso mais importante da página, com os textos de todos para a dica. */
export function summarizeTabActivity(activities: readonly TabActivity[], tab: string): { kind: TabActivityKind; label: string } | null {
  const own = activities
    .filter((activity) => activity.tab === tab)
    .sort((a, b) => PRIORITY.indexOf(a.kind) - PRIORITY.indexOf(b.kind));
  if (own.length === 0) return null;
  return { kind: own[0].kind, label: [...new Set(own.map((activity) => activity.label))].join(', ') };
}
