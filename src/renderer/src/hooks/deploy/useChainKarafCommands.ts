import { useEffect, useState } from 'react';
import { resolveKarafCommands, type ChainKarafCommands } from '../../utils/dependencyChainUtils';

/** Lê o pom do projeto e devolve os comandos do Karaf; `null` quando o pom não dá para usar. */
export async function readChainKarafCommands(projectPath: string): Promise<ChainKarafCommands | null> {
  const pom = await window.electronAPI?.parsePom?.(projectPath).catch(() => null);
  return resolveKarafCommands(pom);
}

/** Comandos do Karaf da última camada, relidos a cada troca de projeto. `isReading` evita avisar antes da hora. */
export function useChainKarafCommands(projectPath: string, enabled: boolean) {
  const [state, setState] = useState<{ path: string; commands: ChainKarafCommands | null } | null>(null);

  useEffect(() => {
    if (!enabled || !projectPath) return;
    let cancelled = false;
    setState(null);
    void readChainKarafCommands(projectPath).then((commands) => {
      if (!cancelled) setState({ path: projectPath, commands });
    });
    return () => {
      cancelled = true;
    };
  }, [projectPath, enabled]);

  const isCurrent = state?.path === projectPath;
  return { commands: isCurrent ? state.commands : null, isReading: !isCurrent };
}
