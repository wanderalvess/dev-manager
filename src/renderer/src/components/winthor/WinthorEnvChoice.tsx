import React from 'react';
import { BookOpen, Check, Columns2, Container, Monitor, type LucideIcon } from 'lucide-react';
import type { EnvPartState, EnvSummary, WinthorEnvKind, WinthorEnvView } from '../../utils/winthorEnvChoice';

const OPTIONS: { kind: WinthorEnvKind; icon: LucideIcon; title: string; text: string; facts: [string, string][] }[] = [
  {
    kind: 'local',
    icon: Monitor,
    title: 'Ambiente local (Windows)',
    text: 'WTA e WSH instalados neste computador, como serviços do Windows.',
    facts: [
      ['Bom para', 'depurar o WTA, usar o WinThor desktop e testar com PDV, SiTef e 2099.'],
      ['Precisa de', 'um banco Oracle respondendo e o Hub aberto como administrador.'],
      ['O Hub', 'instala o WTA e o WSH e copia o WinThor. O Oracle e a ativação do WinThor são por chamado.']
    ]
  },
  {
    kind: 'docker',
    icon: Container,
    title: 'Ambiente Docker',
    text: 'Banco Oracle, WTA e WSH em containers, dentro do WSL.',
    facts: [
      ['Bom para', 'começar do zero, ter versões lado a lado e refazer sem medo.'],
      ['Precisa de', 'WSL com Docker e acesso ao projeto INFR-Docker.'],
      ['O Hub', 'monta tudo, inclusive o banco. Leva de 40 minutos a 1 hora na primeira vez.']
    ]
  }
];

const PILL: Record<EnvSummary['tone'], string> = {
  success: 'bg-success/10 text-success',
  warning: 'bg-warning/10 text-warning',
  danger: 'bg-danger/10 text-danger',
  info: 'bg-primary/10 text-primary',
  neutral: 'bg-muted text-muted-foreground'
};

const PART: Record<EnvPartState, { dot: string; text: string }> = {
  running: { dot: 'bg-success', text: 'no ar' },
  stopped: { dot: 'bg-warning', text: 'parado' },
  absent: { dot: 'border border-muted-foreground', text: 'não tem' }
};

interface WinthorEnvChoiceProps {
  /** null: a pessoa ainda não escolheu, e os cartões explicam cada opção */
  view: WinthorEnvView | null;
  onChange: (view: WinthorEnvView) => void;
  summaries: Record<WinthorEnvKind, EnvSummary>;
  onOpenManual: (kind: WinthorEnvKind) => void;
}

/**
 * Primeira decisão da tela Ambiente WinThor: Local, Docker ou os dois. Cada cartão traz o estado daquele ambiente,
 * mesmo quando ele não está aberto, e leva ao guia dele.
 */
export const WinthorEnvChoice: React.FC<WinthorEnvChoiceProps> = ({ view, onChange, summaries, onOpenManual }) => {
  const first = view === null;
  return (
    <section className="space-y-3" aria-label="Escolha do ambiente" data-tour="winthor-choice">
      {first && (
        <div>
          <h2 className="text-xl font-bold text-foreground">Com qual ambiente você vai trabalhar?</h2>
          <p className="text-sm text-muted-foreground mt-0.5">Os dois entregam banco, WTA e WSH. Você pode trocar quando quiser, e ter os dois no mesmo computador.</p>
        </div>
      )}
      <div role="radiogroup" aria-label="Ambiente" className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto] gap-3 items-stretch">
        {OPTIONS.map(({ kind, icon: Icon, title, text, facts }) => {
          const summary = summaries[kind];
          const checked = view === kind;
          const shown = checked || view === 'both';
          return (
            <div key={kind} className={`relative rounded-[14px] border bg-card p-4 flex flex-col gap-2.5 transition-colors ${shown ? 'border-primary ring-1 ring-primary/40' : 'border-border hover:border-primary/40'}`}>
              {/* O ::after estica a área clicável para o cartão inteiro; só o link do guia fica por cima */}
              <button type="button" role="radio" aria-checked={checked} onClick={() => onChange(kind)} className="text-left flex items-start gap-3 cursor-pointer focus-visible:outline-none after:absolute after:inset-0 after:rounded-[14px] focus-visible:after:ring-2 focus-visible:after:ring-primary">
                <span className={`w-10 h-10 shrink-0 rounded-xl flex items-center justify-center ${shown ? 'bg-primary text-primary-foreground' : 'bg-muted text-muted-foreground'}`}>
                  <Icon className="w-5 h-5" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="flex flex-wrap items-center gap-2">
                    <span className="text-base font-semibold text-foreground">{title}</span>
                    <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${PILL[summary.tone]}`}>{summary.label}</span>
                  </span>
                  <span className="block text-sm text-muted-foreground mt-0.5">{text}</span>
                </span>
                {shown && <Check className="w-4 h-4 mt-1 shrink-0 text-primary" aria-hidden />}
              </button>
              {first && (
                <dl className="text-sm space-y-1.5 xl:pl-[52px]">
                  {facts.map(([name, value]) => (
                    <div key={name} className="xl:flex xl:gap-2">
                      <dt className="shrink-0 w-24 font-semibold text-foreground">{name}</dt>
                      <dd className="text-foreground/80">{value}</dd>
                    </div>
                  ))}
                </dl>
              )}
              <div className="mt-auto pl-[52px] flex flex-wrap items-center justify-between gap-x-4 gap-y-1.5">
                <ul className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground" aria-label={`Estado: ${title}`}>
                  {summary.parts.map((p) => (
                    <li key={p.label} className="flex items-center gap-1.5">
                      <span className={`w-2 h-2 rounded-full ${PART[p.state].dot}`} aria-hidden />
                      <span className="text-foreground">{p.label}</span> {PART[p.state].text}
                    </li>
                  ))}
                </ul>
                <button type="button" onClick={() => onOpenManual(kind)} className="relative z-10 inline-flex items-center gap-1.5 text-xs font-medium text-primary hover:underline cursor-pointer">
                  <BookOpen className="w-3.5 h-3.5" /> Ver o guia
                </button>
              </div>
            </div>
          );
        })}
        <button
          type="button"
          role="radio"
          aria-checked={view === 'both'}
          onClick={() => onChange('both')}
          className={`rounded-[14px] border px-5 py-3 flex lg:flex-col items-center justify-center gap-2 text-sm font-semibold cursor-pointer transition-colors ${view === 'both' ? 'border-primary ring-1 ring-primary/40 bg-primary/5 text-primary' : 'border-border bg-card text-foreground hover:border-primary/40'}`}
        >
          <Columns2 className="w-5 h-5" />
          Ver os dois
        </button>
      </div>
    </section>
  );
};
