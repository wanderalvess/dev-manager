import React, { useState } from 'react';
import { Loader2 } from 'lucide-react';
import type { useTestCompleteFromFailure } from '../../../hooks/testcomplete/useTestCompleteFromFailure';
import { Modal } from '../../ui/Modal';
import { BUTTON_CLASS, LONG_TEXT_CLASS, PRIMARY_BUTTON_CLASS } from '../Section';

type Finder = ReturnType<typeof useTestCompleteFromFailure>;

const RoutineQuestion: React.FC<{ suite: string; routines: string[]; suggestion: string; onConfirm: (routine: string) => void }> = ({
  suite,
  routines,
  suggestion,
  onConfirm
}) => {
  const [routine, setRoutine] = useState(suggestion);
  return (
    <form
      className="space-y-3"
      onSubmit={(event) => {
        event.preventDefault();
        onConfirm(routine);
      }}
    >
      <label className="flex flex-col gap-1.5 text-sm text-foreground">
        <span className={LONG_TEXT_CLASS}>De que rotina é a suíte “{suite || 'sem nome'}”?</span>
        <select value={routine} onChange={(e) => setRoutine(e.target.value)} className="h-9 px-2 rounded-[8px] border border-border bg-background text-sm">
          {routines.map((name) => (
            <option key={name} value={name}>
              {name}
            </option>
          ))}
        </select>
      </label>
      <p className="text-xs text-muted-foreground">O Hub lembra da resposta para as próximas falhas. Dá para apagar em Configurações.</p>
      <button type="submit" className={PRIMARY_BUTTON_CLASS}>
        Confirmar
      </button>
    </form>
  );
};

export const FailureStepsDialog: React.FC<{ finder: Finder; onConfigure: () => void }> = ({ finder, onConfigure }) => {
  const { request, state } = finder;
  if (!request) return null;
  const body = () => {
    switch (state.stage) {
      case 'loading':
        return (
          <p className="flex items-center gap-2 text-sm text-muted-foreground">
            <Loader2 className="w-4 h-4 animate-spin" /> Lendo os projetos.
          </p>
        );
      case 'error':
        return (
          <p role="alert" className="text-sm text-warning">
            {state.message}
          </p>
        );
      case 'no-projects':
        return (
          <div className="space-y-3 text-sm text-foreground">
            <p>Nenhum projeto com cenários. Informe as pastas dos projetos do TestComplete.</p>
            <button
              type="button"
              className={PRIMARY_BUTTON_CLASS}
              onClick={() => {
                finder.close();
                onConfigure();
              }}
            >
              Abrir Configurações
            </button>
          </div>
        );
      case 'routine':
        return <RoutineQuestion suite={request.suite} routines={state.routines} suggestion={state.suggestion} onConfirm={finder.confirm} />;
      case 'choose':
        return (
          <div className="space-y-2">
            <p className="text-sm text-foreground">Há mais de um cenário com este nome. Qual é?</p>
            <ul className="divide-y divide-border rounded-lg border border-border">
              {state.matches.map((row) => (
                <li key={row.key}>
                  <button type="button" onClick={() => finder.pick(row)} className={`w-full text-left px-3 py-2 hover:bg-muted cursor-pointer ${LONG_TEXT_CLASS}`}>
                    <span className="block text-sm font-medium text-primary">{row.scenario.name}</span>
                    <span className="block text-xs text-muted-foreground">{[row.routine, row.project, ...row.scenario.folders].join(' › ')}</span>
                  </button>
                </li>
              ))}
            </ul>
          </div>
        );
      case 'not-found':
        return (
          <div className="space-y-3 text-sm text-foreground">
            <p className={LONG_TEXT_CLASS}>
              Não achei “{request.scenario.name}” nos projetos da rotina {state.routine}. A pasta pode estar desatualizada, ou a suíte ser de
              outra rotina.
            </p>
            <button type="button" className={BUTTON_CLASS} onClick={finder.changeRoutine}>
              Escolher outra rotina
            </button>
          </div>
        );
    }
  };
  return (
    <Modal open onClose={finder.close} size="md" title="Ver passo a passo" description={request.scenario.name}>
      {body()}
    </Modal>
  );
};
