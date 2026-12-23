import React from 'react';
import { ChevronRight, Loader2, Trash2 } from 'lucide-react';
import type { TestCompleteResult } from '../../../../../shared/testCompleteTypes';
import { formatPercent, formatStart, plural } from '../../../../../shared/testCompleteText';
import { useTestCompleteRecents } from '../../../hooks/testcomplete/useTestCompleteRecents';
import { BUTTON_CLASS, Section } from '../Section';

export const RecentResults: React.FC<{ onOpen: (result: TestCompleteResult) => void }> = ({ onOpen }) => {
  const { recents, openingId, open, clear } = useTestCompleteRecents(onOpen);
  if (recents.length === 0) return null;
  return (
    <Section
      title="Comparações recentes"
      hint="Reabre sem ler os logs de novo. O Hub guarda nesta máquina os 20 últimos resultados, e não os arquivos .mht."
      actions={
        <button type="button" onClick={clear} className={BUTTON_CLASS}>
          <Trash2 className="w-3.5 h-3.5" /> Apagar todas
        </button>
      }
    >
      <ul className="-mx-2">
        {recents.map(({ id, suite, runs, startedAt, passed, total }) => (
          <li key={id} className="border-t border-border/60">
            <button
              type="button"
              onClick={() => open(id)}
              disabled={openingId !== null}
              className="w-full flex items-center gap-3 px-2 py-2 text-left text-xs text-muted-foreground rounded-[8px] hover:bg-muted transition-colors cursor-pointer disabled:cursor-wait"
            >
              <span className="flex-1 min-w-0 flex flex-wrap items-baseline gap-x-4 gap-y-0.5">
                <strong className="flex-1 basis-56 min-w-0 font-semibold text-foreground break-words">{suite || 'Suíte sem nome'}</strong>
                <span className="w-24">{plural(runs, 'execução', 'execuções')}</span>
                <span className="w-44">{runs > 1 ? 'última em ' : 'em '}{formatStart(startedAt)}</span>
                <span className="w-28 tabular-nums">{total === 0 ? 'sem cenários' : `${formatPercent(passed, total)} aprovados`}</span>
              </span>
              {openingId === id ? <Loader2 className="w-4 h-4 animate-spin shrink-0" /> : <ChevronRight className="w-4 h-4 shrink-0" />}
            </button>
          </li>
        ))}
      </ul>
    </Section>
  );
};
