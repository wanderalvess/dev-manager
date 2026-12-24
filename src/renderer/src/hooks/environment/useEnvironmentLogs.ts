import { useEffect } from 'react';
import { useKarafConsole, type ConsoleEntry } from '../karafConsole/KarafConsoleContext';

export type EnvironmentLogEntry = ConsoleEntry;

interface UseEnvironmentLogsOptions {
  refreshAllStatus: () => void;
}

/** Logs do ambiente vêm do console global; aqui só reagimos aos eventos para atualizar o status da página. */
export function useEnvironmentLogs({ refreshAllStatus }: UseEnvironmentLogsOptions) {
  const { logs, setLogs, subscribe } = useKarafConsole();

  useEffect(
    () =>
      subscribe((event) => {
        if (event.kind !== 'karaf-stdout' && (event.log.message.includes('sucesso') || event.log.message.includes('🎉'))) {
          refreshAllStatus();
        }
      }),
    [subscribe, refreshAllStatus]
  );

  return { logs, setLogs };
}
