import { useState } from 'react';
import type { ExecutionHistoryItem } from '../../utils/dbPageTypes';
import { addHistoryEntry } from '../../utils/historyEntries';
import { requestConfirm } from '../../components/ui/confirmService';

const HISTORY_KEY = 'devManager:dbHistory';

/** Histórico persistente de execuções (ver os limites em `historyEntries`). */
export function useDatabaseHistory() {
  const [history, setHistory] = useState<ExecutionHistoryItem[]>(() => {
    try {
      const saved = localStorage.getItem(HISTORY_KEY);
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  const addHistoryItem = (item: ExecutionHistoryItem) => {
    setHistory((prev) => {
      const updated = addHistoryEntry(prev, item);
      try {
        localStorage.setItem(HISTORY_KEY, JSON.stringify(updated));
      } catch {
        // Ignore storage errors
      }
      return updated;
    });
  };

  const handleClearHistory = async () => {
    if (await requestConfirm({ title: 'Limpar histórico?', message: 'Deseja limpar todo o histórico de consultas salvas?', confirmLabel: 'Limpar', tone: 'warning' })) {
      setHistory([]);
      try {
        localStorage.removeItem(HISTORY_KEY);
      } catch {
        // Ignore storage errors
      }
    }
  };

  return { history, addHistoryItem, handleClearHistory };
}
