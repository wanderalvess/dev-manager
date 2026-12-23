import React, { useMemo, useState } from 'react';
import { ArrowLeft, Loader2, RefreshCw } from 'lucide-react';
import type { TestCompleteScenarioDetail } from '../../../../../shared/testCompleteProjectTypes';
import type { TestCompleteSettings } from '../../../../../shared/testCompleteSettings';
import type { TestCompleteStep, TestCompleteStepPart } from '../../../../../shared/testCompleteStepTypes';
import { plural } from '../../../../../shared/testCompleteText';
import { showUnknowns } from '../../../../../shared/testCompleteUnknown';
import { groupRepeated, neededValues } from '../../../utils/testCompleteStepView';
import { BUTTON_CLASS, LONG_TEXT_CLASS, Section } from '../Section';
import { Notices } from './Notices';
import { StepCard } from './StepCard';
import type { RenameField } from './StepSentence';

const PARTS: { part: TestCompleteStepPart | null; title: string; hint: string }[] = [
  { part: 'before', title: 'Antes de começar', hint: 'Rode na ordem e faça COMMIT. Anote o resultado de cada SELECT: é o valor de antes.' },
  { part: 'screen', title: 'Na tela', hint: 'O que fazer no programa, na ordem.' },
  { part: 'check', title: 'Conferir no banco', hint: 'Compare o resultado de cada consulta com os valores esperados.' },
  { part: 'restore', title: 'Voltar ao normal', hint: 'Só depois da conferência. Não rode antes da venda. Se o valor anotado era outro, use o anotado.' },
  { part: null, title: 'Passo a passo', hint: 'Este cenário não confere nada no banco, então não dá para saber onde a preparação termina. Os passos vão numa sequência só.' }
];

interface Props {
  detail: TestCompleteScenarioDetail;
  settings: TestCompleteSettings;
  onBack: () => void;
  onReload: () => void;
  onRename: RenameField;
  onSaveValues: (values: Record<string, string>) => void;
}

export const ScenarioView: React.FC<Props> = ({ detail, settings, onBack, onReload, onRename, onSaveValues }) => {
  const [technical, setTechnical] = useState(false);
  const [typed, setTyped] = useState<Record<string, string>>({});
  const { scenario, routine, connections, result } = detail;

  const values = useMemo(() => new Map(Object.entries({ ...settings.values, ...typed })), [settings.values, typed]);
  const options = { fieldNames: settings.fieldNames, values };
  const needed = useMemo(() => neededValues(result.steps), [result.steps]);
  const parts = PARTS.map((p) => ({ ...p, steps: result.steps.filter((s: TestCompleteStep) => s.part === p.part) })).filter((p) => p.steps.length > 0);
  const anchor = (part: TestCompleteStepPart | null) => `testcomplete-parte-${part ?? 'unica'}`;

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-start gap-3">
        <button type="button" onClick={onBack} className={BUTTON_CLASS}>
          <ArrowLeft className="w-3.5 h-3.5" /> Cenários
        </button>
        <div className="flex-1 min-w-0">
          <h2 className={`text-base font-bold text-foreground ${LONG_TEXT_CLASS}`}>{scenario.name}</h2>
          <p className={`text-xs text-muted-foreground ${LONG_TEXT_CLASS}`}>
            {[routine, ...scenario.folders].join(' › ')} · {plural(result.steps.length, 'passo', 'passos')}
            {result.title && result.title !== scenario.name ? ` · na automação: ${showUnknowns(result.title)}` : ''}
          </p>
        </div>
        <label className="flex items-center gap-2 text-xs text-foreground cursor-pointer h-8">
          <input type="checkbox" checked={technical} onChange={(e) => setTechnical(e.target.checked)} /> Mostrar detalhes técnicos
        </label>
        <button type="button" onClick={onReload} className={BUTTON_CLASS} title="Lê os arquivos do projeto de novo">
          <RefreshCw className="w-3.5 h-3.5" /> Atualizar
        </button>
      </div>
      <Notices notices={result.notices} />
      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_18rem] items-start">
        <div className="space-y-5 min-w-0 order-2 lg:order-1">
          {parts.map(({ part, title, hint, steps }, i) => (
            <section key={title} id={anchor(part)} aria-label={title} className="scroll-mt-2">
              <h2 className="text-sm font-bold text-foreground">{part === null ? title : `${i + 1}. ${title}`}</h2>
              <p className={`text-xs mb-2 ${part === 'restore' || part === null ? 'text-warning' : 'text-muted-foreground'}`}>{hint}</p>
              <ul className="space-y-2">
                {groupRepeated(steps, options).map((group) => (
                  <StepCard key={group.step.number} group={group} options={options} connections={connections} technical={technical} onRename={onRename} />
                ))}
              </ul>
            </section>
          ))}
          {result.steps.length === 0 && <p className="text-sm text-muted-foreground">O Hub não encontrou passos neste cenário.</p>}
        </div>
        <aside className="space-y-3 order-1 lg:order-2 lg:sticky lg:top-0">
          {parts.length > 1 && (
            <Section title="Neste cenário">
              <ol className="space-y-1 text-xs">
                {parts.map(({ part, title, steps }, i) => (
                  <li key={title}>
                    <button type="button" className="text-primary hover:underline cursor-pointer" onClick={() => document.getElementById(anchor(part))?.scrollIntoView({ behavior: 'smooth' })}>
                      {i + 1}. {title}
                    </button>
                    <span className="text-muted-foreground"> · {plural(steps.length, 'passo', 'passos')}</span>
                  </li>
                ))}
              </ol>
            </Section>
          )}
          {needed.length > 0 && (
            <Section title="Valores da sua máquina" hint="A automação calcula na hora. O que você digitar preenche os SQLs desta página.">
              <div className="space-y-2">
                {needed.map((name) => (
                  <label key={name} className="flex flex-col gap-1 text-xs text-muted-foreground">
                    <span className={`font-mono ${LONG_TEXT_CLASS}`}>&lt;{name}&gt;</span>
                    <input
                      value={values.get(name) ?? ''}
                      onChange={(e) => setTyped((t) => ({ ...t, [name]: e.target.value }))}
                      onBlur={() => name in typed && onSaveValues({ [name]: typed[name] })}
                      className="h-8 px-2 rounded-[8px] border border-border bg-background text-xs text-foreground"
                    />
                  </label>
                ))}
              </div>
            </Section>
          )}
        </aside>
      </div>
    </div>
  );
};

export const ScenarioLoading: React.FC<{ name: string; error: string | null; onBack: () => void }> = ({ name, error, onBack }) => (
  <div className="space-y-3">
    <button type="button" onClick={onBack} className={BUTTON_CLASS}>
      <ArrowLeft className="w-3.5 h-3.5" /> Cenários
    </button>
    {error ? (
      <p role="alert" className="text-sm rounded-lg border border-warning/40 bg-warning/10 px-3 py-2 text-foreground">
        {name}: {error}
      </p>
    ) : (
      <p className="flex items-center gap-2 text-sm text-muted-foreground">
        <Loader2 className="w-4 h-4 animate-spin" /> Lendo {name}.
      </p>
    )}
  </div>
);
