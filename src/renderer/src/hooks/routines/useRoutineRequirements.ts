import { useCallback, useEffect, useRef, useState } from 'react';
import type { RoutineItem, RoutineRequirementsResult } from '../../../../shared/types';

/** Rotina recém-instalada: a lista só aparece quando o WinThor descompacta o pacote, logo depois de abrir. */
const WATCH_INTERVAL_MS = 3000;
const WATCH_LIMIT_MS = 2 * 60_000;

export interface RequirementsPrompt {
  routine: RoutineItem;
  result: RoutineRequirementsResult;
  /** O WinThor já foi aberto e está mostrando o aviso dele. */
  alreadyOpened: boolean;
}

async function check(routine: RoutineItem): Promise<RoutineRequirementsResult | null> {
  try {
    return await window.electronAPI.getRoutineRequirements(routine.fullPath);
  } catch (err) {
    console.warn('[Rotinas] Falha ao conferir as dependências:', err);
    return null;
  }
}

/**
 * Abre a rotina depois de conferir o que ela exige do banco. Só interrompe quando há algo pendente: se não der para
 * conferir (WTA fora do ar, lista ainda indisponível), abre como sempre e o próprio WinThor avisa.
 */
export function useRoutineRequirements(launch: (routine: RoutineItem) => Promise<boolean>) {
  const [checkingId, setCheckingId] = useState<string | null>(null);
  const [prompt, setPrompt] = useState<RequirementsPrompt | null>(null);
  // Cada abertura cancela a espera da anterior
  const run = useRef(0);
  useEffect(() => () => void run.current++, []);

  const open = async (routine: RoutineItem) => {
    const current = ++run.current;
    setCheckingId(routine.id);
    const result = await check(routine);
    if (current !== run.current) return;
    setCheckingId(null);
    if (result?.pending.length) {
      setPrompt({ routine, result, alreadyOpened: false });
      return;
    }
    const opened = await launch(routine);
    if (!opened || result?.status !== 'missing') return;

    const limit = Date.now() + WATCH_LIMIT_MS;
    while (Date.now() < limit) {
      await new Promise((resolve) => setTimeout(resolve, WATCH_INTERVAL_MS));
      if (current !== run.current) return;
      const later = await check(routine);
      if (current !== run.current) return;
      if (!later || later.status === 'missing') continue;
      if (later.pending.length) setPrompt({ routine, result: later, alreadyOpened: true });
      return;
    }
  };

  /** Só confere, sem abrir a rotina; devolve o que dizer quando não há nada pendente. */
  const inspect = async (routine: RoutineItem): Promise<string | null> => {
    const current = ++run.current;
    setCheckingId(routine.id);
    const result = await check(routine);
    if (current !== run.current) return null;
    setCheckingId(null);
    if (result?.pending.length) {
      setPrompt({ routine, result, alreadyOpened: false });
      return null;
    }
    if (!result || result.status === 'error') return result?.message || 'Não deu para consultar o WTA. Confira se ele está no ar e tente de novo.';
    if (result.status === 'missing') return 'O WinThor ainda não descompactou esta versão, então a lista do que ela exige não existe no disco. Abra a rotina uma vez e confira de novo.';
    if (result.status === 'none') return 'Esta rotina não declara nenhuma exigência do banco.';
    const legacy = result.legacy.length ? ` ${result.legacy.length} exigência(s) de rotinas antigas não são conferidas pelo Hub.` : '';
    return `O banco atende: ${result.okCount} objeto(s) já estão na versão exigida.${legacy}`;
  };

  const close = useCallback(() => setPrompt(null), []);
  const launchNow = (routine: RoutineItem) => {
    setPrompt(null);
    void launch(routine);
  };

  return { checkingId, prompt, open, inspect, close, launchNow };
}
