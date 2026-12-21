import React from 'react';
import type { IssueRunCase } from '../../../../../shared/issueRun';
import { caseChip, caseProgressText, type CaseChipTone } from '../../../utils/issueRunRun';

const CHIP_TONE: Record<CaseChipTone, string> = {
  muted: 'bg-muted text-muted-foreground',
  primary: 'bg-primary/15 text-primary',
  success: 'bg-success/15 text-success',
  danger: 'bg-danger/15 text-danger',
  warning: 'bg-warning/15 text-warning'
};

/** Coluna dos casos do fluxo: chave, nome, andamento e estado. Clicar abre o caso. */
export const RunCaseList: React.FC<{ cases: IssueRunCase[]; currentKey: string | undefined; onSelect: (key: string) => void }> = ({ cases, currentKey, onSelect }) => (
  <aside className="w-[260px] shrink-0 flex flex-col min-h-0" aria-label="Casos desta issue">
    <h2 className="text-xs font-medium text-muted-foreground mb-2">Casos desta issue</h2>
    <ul className="flex-1 min-h-0 overflow-y-auto space-y-2 pr-1">
      {cases.map((c) => {
        const active = c.key === currentKey;
        const chip = caseChip(c, active);
        return (
          <li key={c.key}>
            <button
              type="button"
              aria-current={active ? 'true' : undefined}
              className={`w-full text-left rounded-[12px] border p-3 space-y-1.5 cursor-pointer transition-colors ${active ? 'border-primary bg-primary/5' : 'border-border bg-card hover:bg-muted'}`}
              onClick={() => onSelect(c.key)}
            >
              <span className="flex items-center justify-between gap-2">
                <span className="font-mono text-[13px] font-semibold text-foreground">{c.key}</span>
                <span className={`shrink-0 rounded-full px-2.5 py-0.5 text-xs font-medium ${CHIP_TONE[chip.tone]}`}>{chip.label}</span>
              </span>
              <span className="block text-sm text-foreground">{c.name}</span>
              <span className="block text-xs text-muted-foreground">{caseProgressText(c)}</span>
            </button>
          </li>
        );
      })}
    </ul>
    <p className="mt-3 rounded-[10px] bg-muted px-3 py-2.5 text-xs text-muted-foreground">
      <kbd className="font-sans font-semibold text-foreground">Ctrl+V</kbd> cola o print no passo selecionado; <kbd className="font-sans font-semibold text-foreground">Ctrl+Shift+E</kbd> captura a tela e põe no passo.
    </p>
  </aside>
);
