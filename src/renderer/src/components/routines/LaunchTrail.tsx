import React from 'react';
import { AlertTriangle, Check, Circle, Copy, Loader2, X } from 'lucide-react';
import { useCopyToClipboard } from '../../hooks/useCopyToClipboard';
import { getAppPage } from '../../utils/appPages';
import type { LaunchAction, LaunchHelp, TrailState, TrailStep } from '../../utils/launchTrail';
import { PRIMARY_CLASS, SECONDARY_CLASS } from './areaUi';

const LOOK: Record<TrailState, { bar: string; text: string; icon: React.ElementType; spin?: boolean; label: string }> = {
  idle: { bar: 'border-border', text: 'text-muted-foreground', icon: Circle, label: 'Aguardando' },
  ok: { bar: 'border-success', text: 'text-success', icon: Check, label: 'Certo' },
  busy: { bar: 'border-primary', text: 'text-primary', icon: Loader2, spin: true, label: 'Em andamento' },
  warn: { bar: 'border-warning', text: 'text-warning', icon: AlertTriangle, label: 'Atenção' },
  fail: { bar: 'border-danger', text: 'text-danger', icon: X, label: 'Parou aqui' }
};

/** As etapas da abertura, da sessão até a janela da rotina: mostra em qual delas parou. */
export const LaunchTrail: React.FC<{ steps: TrailStep[] }> = ({ steps }) => (
  <ol aria-label="Etapas da abertura" aria-live="polite" className="grid grid-cols-2 min-[1300px]:grid-cols-4 gap-x-2 gap-y-3">
    {steps.map((step) => {
      const { bar, text, icon: Icon, spin, label } = LOOK[step.state];
      return (
        <li key={step.id} className={`min-w-0 border-t-[3px] pt-2 ${bar}`}>
          <span className="flex items-start gap-1 text-xs font-semibold text-foreground">
            <Icon className={`w-3.5 h-3.5 mt-px shrink-0 ${text} ${spin ? 'animate-spin' : ''}`} aria-label={label} />
            {step.label}
          </span>
          <span className="block text-xs text-muted-foreground break-words">{step.text}</span>
        </li>
      );
    })}
  </ol>
);

const ACTION_LABEL: Record<LaunchAction, string> = {
  retry: 'Tentar de novo',
  direct: 'Abrir direto, sem sessão',
  objects: 'Ver objetos de banco',
  version: 'Trocar a versão',
  'download-start': 'Baixar do WTA',
  recheck: 'Verificar de novo',
  winthor: `Abrir ${getAppPage('winthor').label}`,
  settings: 'Abrir Configurações'
};

/** O que aconteceu e o que fazer, logo abaixo da etapa que parou. */
export const LaunchHelpPanel: React.FC<{ help: LaunchHelp; onAction: (action: LaunchAction) => void }> = ({ help, onAction }) => {
  const { copy, copiedKey } = useCopyToClipboard(2000);
  // Com chamado, tentar de novo antes dele não resolve: copiar o texto é a ação principal
  const { ticket } = help;
  return (
    <section role="alert" className="rounded-[10px] border border-border p-3.5 space-y-2.5">
      <div>
        <h3 className="font-semibold">{help.title}</h3>
        {help.detail && <p className="text-xs text-muted-foreground break-words select-text">{help.detail}</p>}
      </div>
      <div>
        <h4 className="text-xs font-semibold">Como resolver</h4>
        <ol className="mt-1 list-decimal pl-5 space-y-0.5">
          {help.steps.map((step) => (
            <li key={step}>{step}</li>
          ))}
        </ol>
      </div>
      <div className="flex flex-wrap gap-2">
        {ticket && (
          <button type="button" onClick={() => void copy(ticket)} className={PRIMARY_CLASS}>
            {copiedKey ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />} <span role="status">{copiedKey ? 'Copiado' : 'Copiar texto do chamado'}</span>
          </button>
        )}
        {help.actions.map((action, i) => (
          <button key={action} type="button" onClick={() => onAction(action)} className={i === 0 && !ticket ? PRIMARY_CLASS : SECONDARY_CLASS}>
            {ACTION_LABEL[action]}
          </button>
        ))}
      </div>
      {help.raw && (
        <p className="border-t border-border pt-2 font-mono text-xs text-muted-foreground break-words select-text">{help.raw.from}: {help.raw.text}</p>
      )}
    </section>
  );
};
