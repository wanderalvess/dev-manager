import React from 'react';
import { ONBOARDING_STEPS } from '../onboardingContent';

// Cartão da direita do primeiro acesso: as etapas do onboarding (a abertura fica em SplashIntro e a tela de início em StartHome).

const PANEL =
  'relative w-full max-w-xl justify-self-center lg:justify-self-end rounded-3xl border border-border bg-card p-6 sm:p-8 flex flex-col gap-6 shadow-xl shadow-foreground/5 overflow-hidden';
const EYEBROW = 'font-mono text-xs font-bold tracking-[0.14em] text-muted-foreground';

export const SplashStepsPanel: React.FC = () => (
  <section aria-label="O que vem na configuração" className={`${PANEL} animate-splash-rise`}>
    <div className="flex items-center justify-between gap-4">
      <span className={EYEBROW}>CONFIGURAÇÃO EM {ONBOARDING_STEPS.length} ETAPAS</span>
      <span className="flex items-center gap-2 font-mono text-xs text-success">
        <span className="w-2 h-2 rounded-full bg-success animate-live-dot" aria-hidden="true" /> tudo carregado
      </span>
    </div>
    {/* Linha do tempo: o fio liga as etapas, a primeira já vem acesa */}
    <ol className="relative m-0 p-0 list-none flex flex-col">
      <span aria-hidden="true" className="absolute left-[1.15rem] top-5 bottom-5 w-px bg-border" />
      {ONBOARDING_STEPS.map((s, i) => (
        <li
          key={s.id}
          className="relative min-h-13 px-1 flex items-center gap-4 animate-splash-rise"
          style={{ animationDelay: `${0.15 + i * 0.06}s` }}
        >
          <span
            className={`relative w-9 h-9 shrink-0 rounded-full flex items-center justify-center font-mono text-xs font-bold ${
              i === 0
                ? 'bg-primary text-primary-foreground shadow-md shadow-primary/30'
                : 'border border-border bg-card text-muted-foreground'
            }`}
          >
            {String(i + 1).padStart(2, '0')}
          </span>
          <span className="flex flex-col">
            <span className="font-bold">{s.label}</span>
            <span className="text-sm text-muted-foreground">{s.hint}</span>
          </span>
        </li>
      ))}
    </ol>
  </section>
);
