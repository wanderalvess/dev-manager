import React from 'react';
import { SPLASH_BOOT_ITEMS } from '../onboardingContent';
import { SplashLogoAssemble } from './SplashLogoAssemble';

const TITLE_WORDS = [
  { word: 'Hub', accent: false, delay: 0.7 },
  { word: 'Manager', accent: true, delay: 0.82 }
];

interface SplashIntroProps {
  /** Áreas do Hub já prontas (enche a barra de progresso) */
  completed: number;
  /** Intervalo entre uma área e a seguinte: a barra desliza nesse tempo, sem degraus */
  lineMs: number;
  /** A abertura terminou (ou foi pulada): a cena some com a câmera avançando e avisa em `onGone` */
  leaving: boolean;
  appVersion: string;
  onSkip: () => void;
  onGone: () => void;
}

/**
 * A abertura do Hub, numa cena só no centro da tela: a luz do tema acende, um risco de luz atravessa, o logo pousa e
 * se monta, o nome sobe de trás de uma máscara e uma barra fina mostra as áreas ficando prontas. Fica por cima da tela
 * seguinte, que já está montada embaixo, e sai num fundido em vez de um corte. Tudo é transform e opacity (compositor):
 * nada de blur, de filtro nem de propriedade que refaça o layout, para não engasgar enquanto o app monta por baixo.
 */
export const SplashIntro: React.FC<SplashIntroProps> = ({ completed, lineMs, leaving, appVersion, onSkip, onGone }) => {
  const total = SPLASH_BOOT_ITEMS.length;
  const ready = completed >= total;
  return (
    <div
      className={`absolute inset-0 z-10 bg-background flex flex-col overflow-hidden ${leaving ? 'animate-splash-exit pointer-events-none' : ''}`}
      onAnimationEnd={(e) => {
        if (leaving && e.target === e.currentTarget) onGone();
      }}
    >
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 splash-dot-grid" />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute left-1/2 top-1/2 w-[72rem] h-[46rem] -ml-[36rem] -mt-[25rem] bg-[radial-gradient(ellipse_at_center,hsl(var(--primary)/0.22)_0%,transparent_62%)] animate-splash-glow-in"
      />
      <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-1/2 h-40 -mt-28 animate-splash-flare">
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_50%_50%_at_center,hsl(var(--primary)/0.28)_0%,transparent_100%)]" />
        <div className="absolute inset-x-0 top-1/2 h-px bg-gradient-to-r from-transparent via-primary to-transparent" />
      </div>

      <div className={`relative flex-1 min-h-0 flex items-center justify-center px-6 ${leaving ? 'animate-splash-exit-stage' : ''}`}>
        <div className="flex flex-col items-center text-center gap-6 sm:gap-8 animate-splash-drift">
          <SplashLogoAssemble className="w-24 h-24 sm:w-28 sm:h-28" />
          <h1
            aria-label="Hub Manager"
            className="m-0 flex flex-wrap justify-center gap-x-[0.26em] text-6xl sm:text-8xl font-extrabold tracking-tighter leading-none"
          >
            {TITLE_WORDS.map(({ word, accent, delay }) => (
              // A folga embaixo e dos lados evita que a máscara corte a perna do "g" e a borda das letras
              <span key={word} aria-hidden="true" className="overflow-hidden px-[0.05em] -mx-[0.05em] pb-[0.16em] -mb-[0.16em]">
                <span className={`inline-block animate-splash-word ${accent ? 'text-primary' : ''}`} style={{ animationDelay: `${delay}s` }}>
                  {word}
                </span>
              </span>
            ))}
          </h1>
          <span aria-hidden="true" className="h-px w-44 bg-gradient-to-r from-transparent via-foreground/40 to-transparent animate-splash-rule" />
          <p className="m-0 max-w-md text-base sm:text-lg leading-relaxed text-muted-foreground animate-splash-rise" style={{ animationDelay: '1.15s' }}>
            Seu dia de trabalho num lugar só: ambiente, Karaf, banco, deploy e qualidade.
          </p>
        </div>
      </div>

      <footer className="relative shrink-0 h-24 px-5 sm:px-10 pb-7 grid grid-cols-[1fr_auto_1fr] items-end gap-4 font-mono text-xs text-muted-foreground">
        <span className="hidden sm:block animate-splash-rise" style={{ animationDelay: '0.9s' }}>
          HUB MANAGER{appVersion ? ` · v${appVersion}` : ''}
        </span>
        <div
          role="progressbar"
          aria-label="Abertura do Hub"
          aria-valuemin={0}
          aria-valuemax={total}
          aria-valuenow={completed}
          aria-valuetext={ready ? 'Tudo pronto' : `${completed} de ${total} áreas prontas`}
          className="col-start-2 w-64 sm:w-80 flex flex-col items-center gap-3 animate-splash-rise"
          style={{ animationDelay: '0.9s' }}
        >
          <span key={completed} className={`truncate max-w-full animate-splash-rise ${ready ? 'text-success' : ''}`}>
            {ready ? 'Tudo pronto' : SPLASH_BOOT_ITEMS[completed]}
          </span>
          <span className="block w-full h-0.5 rounded-full bg-border overflow-hidden">
            <span
              className="block h-full bg-primary origin-left transition-transform ease-linear"
              style={{ transform: `scaleX(${completed / total})`, transitionDuration: `${lineMs}ms` }}
            />
          </span>
        </div>
        <button
          type="button"
          onClick={onSkip}
          className="col-start-3 justify-self-end min-h-11 px-5 rounded-xl border border-border bg-card/60 hover:text-foreground cursor-pointer transition-colors flex items-center gap-2.5 animate-splash-rise"
          style={{ animationDelay: '0.3s' }}
        >
          Pular abertura <kbd className="px-1.5 py-0.5 rounded-md border border-border bg-card font-mono text-2xs">Esc</kbd>
        </button>
      </footer>
    </div>
  );
};
