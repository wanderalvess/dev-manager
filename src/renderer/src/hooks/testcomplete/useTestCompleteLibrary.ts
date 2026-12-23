import { useEffect, useState } from 'react';
import type { TestCompleteLibraryEntry, TestCompleteProjectListing } from '../../../../shared/testCompleteProjectTypes';
import { showToast } from '../../components/ToastHost';
import { errorText } from '../../utils/issueRunView';
import { rowKey } from '../../utils/testCompleteLibraryView';

/** Resumo dos cenários, lido um projeto por vez depois que a lista já está na tela. */
export function useTestCompleteLibrary(listings: TestCompleteProjectListing[] | null, active: boolean) {
  const [entries, setEntries] = useState<ReadonlyMap<string, TestCompleteLibraryEntry>>(new Map());
  const [reading, setReading] = useState(false);

  useEffect(() => {
    if (!active || !listings) return;
    let current = true;
    void (async () => {
      setReading(true);
      for (const { id, routine, problem } of listings) {
        if (problem) continue;
        try {
          const read = await window.electronAPI.testCompleteReadLibrary(id);
          if (!current) return;
          setEntries((before) => new Map([...before, ...Object.entries(read).map(([scenarioId, entry]) => [rowKey({ projectId: id, scenarioId }), entry] as const)]));
        } catch (err) {
          if (!current) return;
          showToast(`${routine}: não foi possível resumir os cenários. ${errorText(err)}`, 'error');
        }
      }
      setReading(false);
    })();
    return () => {
      current = false;
    };
  }, [active, listings]);

  return { entries, reading };
}
