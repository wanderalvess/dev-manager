import React from 'react';
import { AlertCircle, Check, Loader2 } from 'lucide-react';
import type { AzureInstallProgress } from '../../../../../shared/azureInstallProgress';
import type { RoutineItem } from '../../../../../shared/types';
import { installedInfo, type Companion, type CompanionStatus } from '../../../utils/issueRunCompanions';
import { progressLabel } from '../../../utils/issueRunInstallProgress';

interface CompanionListProps {
  companions: Companion[];
  checked: ReadonlySet<string>;
  status: Record<string, CompanionStatus>;
  progress: AzureInstallProgress | null;
  routines: RoutineItem[];
  disabled: boolean;
  onToggle: (key: string) => void;
  onInstall: () => void;
}

/** Aviso das outras rotinas que a issue cita, com a opção de instalar junto ou separado. */
export const CompanionList: React.FC<CompanionListProps> = ({ companions, checked, status, progress, routines, disabled, onToggle, onInstall }) => {
  if (companions.length === 0) return null;
  const count = companions.filter((c) => checked.has(c.key)).length;
  return (
    <section className="rounded-2xl border border-border bg-card p-5" aria-label="Outras rotinas citadas">
      <h3 className="text-sm font-semibold text-foreground">A issue também cita {companions.length === 1 ? 'outra rotina' : 'outras rotinas'}</h3>
      <p className="mt-0.5 text-xs text-muted-foreground">Marque o que precisar para este teste. Confira a origem: ser citada não quer dizer que é necessária.</p>
      <ul className="mt-3 space-y-2">
        {companions.map((c) => {
          const installed = installedInfo(routines, c);
          const state = status[c.key];
          return (
            <li key={c.key}>
              <label className="flex items-start gap-3 cursor-pointer">
                <input type="checkbox" checked={checked.has(c.key)} disabled={disabled} onChange={() => onToggle(c.key)} className="mt-1 w-4 h-4 accent-primary cursor-pointer" />
                <span className="min-w-0 flex-1 text-sm text-foreground">
                  Rotina {c.routine} <span className="font-mono font-bold">{c.version}</span>
                  <span className="block text-xs text-muted-foreground">
                    {c.origin}
                    {installed.version ? ` · ${installed.state === 'same' ? 'já instalada' : `instalada hoje: ${installed.version}`}` : ''}
                  </span>
                </span>
              </label>
              {state?.state === 'running' && (
                <p className="mt-1 ml-7 text-xs text-foreground flex items-center gap-1.5" aria-live="polite">
                  <Loader2 className="w-3.5 h-3.5 animate-spin text-primary" /> {progressLabel(progress)}
                </p>
              )}
              {state?.state === 'done' && (
                <p className="mt-1 ml-7 text-xs text-success flex items-center gap-1.5">
                  <Check className="w-3.5 h-3.5" /> Instalada.
                </p>
              )}
              {state?.state === 'error' && (
                <p className="mt-1 ml-7 text-xs text-danger flex items-start gap-1.5 break-words" role="alert">
                  <AlertCircle className="w-3.5 h-3.5 mt-0.5 shrink-0" /> {state.message}
                </p>
              )}
            </li>
          );
        })}
      </ul>
      {count > 0 && (
        <button type="button" disabled={disabled} onClick={onInstall} className="mt-3 text-xs font-semibold text-primary hover:underline cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed">
          {count === 1 ? 'Instalar só a marcada' : `Instalar só as ${count} marcadas`}
        </button>
      )}
    </section>
  );
};
