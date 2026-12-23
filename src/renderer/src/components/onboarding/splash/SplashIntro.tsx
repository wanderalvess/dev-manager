import React, { useLayoutEffect, useRef } from 'react';
import { SPLASH_BOOT_ITEMS } from '../onboardingContent';
import { HubAssembly } from './HubAssembly';
import { aimAtStartHive } from './hiveFlight';
import './splashIntro.css';

const TITLE_LINES = [
  { word: 'Hub', delay: 0.25 },
  { word: 'Manager', delay: 0.37 }
];

interface SplashIntroProps {
  /** Áreas do Hub já prontas (acende os cubos e enche o progresso) */
  completed: number;
  /** Intervalo entre uma área e a seguinte: cada trecho do progresso enche nesse tempo */
  lineMs: number;
  /** A abertura terminou (ou foi pulada): a cena sai e avisa em `onGone` */
  leaving: boolean;
  appVersion: string;
  onSkip: () => void;
  onGone: () => void;
}

/**
 * A abertura do Hub, como um pôster que ocupa a janela: à direita o Hub se monta, um cubo por área (HubAssembly); embaixo
 * à esquerda o nome do app em corpo grande, o que ele faz e o progresso, um trecho por área. Fica por cima da tela
 * seguinte, que já está montada embaixo, e sai com a colmeia pousando na da tela de início (ou voando para o logo dela,
 * quando não há colmeia: primeiro acesso e janela estreita).
 */
export const SplashIntro: React.FC<SplashIntroProps> = ({ completed, lineMs, leaving, appVersion, onSkip, onGone }) => {
  const total = SPLASH_BOOT_ITEMS.length;
  const ready = completed >= total;
  const rootRef = useRef<HTMLDivElement>(null);
  // Antes de pintar o primeiro quadro da saída: a tela de baixo já está montada e dá para medir onde pousar
  useLayoutEffect(() => {
    if (leaving && rootRef.current) aimAtStartHive(rootRef.current);
  }, [leaving]);
  return (
    <div
      ref={rootRef}
      className={`splash-intro absolute inset-0 z-10 overflow-hidden ${leaving ? 'is-leaving pointer-events-none' : ''}`}
      onAnimationEnd={(e) => {
        if (leaving && e.target === e.currentTarget) onGone();
      }}
    >
      <div aria-hidden="true" className="intro-bg absolute inset-0 bg-background" />
      <HubAssembly items={SPLASH_BOOT_ITEMS} completed={completed} />

      {appVersion && (
        <p className="intro-chrome absolute left-6 sm:left-10 xl:left-14 top-7 xl:top-10 m-0 text-sm text-muted-foreground tabular-nums animate-splash-rise [animation-delay:0.5s]">
          Versão {appVersion}
        </p>
      )}

      <div className="intro-copy absolute left-0 bottom-0 max-w-full px-6 sm:px-10 xl:px-14 pb-8 xl:pb-12 flex flex-col items-start gap-5 xl:gap-6">
        <h1
          aria-label="Hub Manager"
          className="m-0 flex flex-col text-[clamp(3.5rem,8.4vw,9.5rem)] font-extrabold tracking-[-0.055em] leading-[0.86]"
        >
          {TITLE_LINES.map(({ word, delay }) => (
            // A folga embaixo e dos lados evita que a máscara corte a perna do "g" e a borda das letras
            <span key={word} aria-hidden="true" className="overflow-hidden px-[0.06em] -mx-[0.06em] pb-[0.14em] -mb-[0.14em]">
              <span className="intro-word" style={{ animationDelay: `${delay}s` }}>
                {word}
              </span>
            </span>
          ))}
        </h1>
        <p className="m-0 max-w-[36ch] text-base xl:text-lg leading-relaxed text-muted-foreground animate-splash-rise [animation-delay:0.6s]">
          Seu dia de trabalho num lugar só: ambiente, Karaf, banco, deploy e qualidade.
        </p>
        <div
          role="progressbar"
          aria-label="Abertura do Hub"
          aria-valuemin={0}
          aria-valuemax={total}
          aria-valuenow={completed}
          aria-valuetext={ready ? 'Tudo pronto' : `${completed} de ${total} áreas prontas`}
          className="w-[min(22rem,calc(100vw-3rem))] flex flex-col gap-2.5 animate-splash-rise [animation-delay:0.72s]"
        >
          <span className="flex items-baseline justify-between gap-4 text-sm">
            <span key={completed} className={`truncate font-medium animate-splash-rise ${ready ? 'text-success' : 'text-foreground'}`}>
              {ready ? 'Tudo pronto' : SPLASH_BOOT_ITEMS[completed]}
            </span>
            <span className="shrink-0 text-muted-foreground tabular-nums">
              {completed} de {total}
            </span>
          </span>
          <span className="flex gap-1.5">
            {SPLASH_BOOT_ITEMS.map((item, i) => (
              <span key={item} className="flex-1 h-1 rounded-full bg-border overflow-hidden">
                <span
                  className="block h-full bg-primary origin-left transition-transform ease-out"
                  style={{ transform: `scaleX(${i < completed ? 1 : 0})`, transitionDuration: `${lineMs}ms` }}
                />
              </span>
            ))}
          </span>
        </div>
      </div>

      <button
        type="button"
        onClick={onSkip}
        className="intro-chrome absolute right-5 top-5 sm:top-auto sm:right-10 xl:right-14 sm:bottom-8 xl:bottom-12 min-h-11 px-4 rounded-xl border border-border bg-card text-sm text-muted-foreground hover:text-foreground cursor-pointer transition-colors flex items-center gap-2.5 animate-splash-rise [animation-delay:0.3s]"
      >
        Pular abertura <kbd className="px-1.5 py-0.5 rounded-md border border-border bg-background font-mono text-2xs">Esc</kbd>
      </button>
    </div>
  );
};
