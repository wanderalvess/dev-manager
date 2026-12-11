import React from 'react';
import { ArrowRight, Settings2, SkipForward, Wand2 } from 'lucide-react';
import { AppLogo } from '../../AppLogo';
import { SplashStepsPanel } from './SplashPanels';

// O que o primeiro acesso promete, em uma linha cada (tudo é verdade no OnboardingWizard)
const FIRST_RUN_PROMISES = [
  { icon: Wand2, text: 'Detecta os caminhos do Karaf, da IDE e dos projetos' },
  { icon: SkipForward, text: 'Qualquer etapa dá para pular' },
  { icon: Settings2, text: 'Tudo muda depois em Configurações' }
];

const PAGE_X = 'px-5 sm:px-10 lg:px-16 xl:px-20';

/** Primeira vez no app: depois da abertura, o convite para configurar o Hub e o que vem na configuração. */
export const SplashFirstRun: React.FC<{ appVersion: string; onStartOnboarding: () => void; onExplore: () => void }> = ({
  appVersion,
  onStartOnboarding,
  onExplore
}) => (
  <>
    <header className={`relative h-16 shrink-0 ${PAGE_X} flex items-center font-mono text-xs text-muted-foreground`}>
      HUB MANAGER{appVersion ? ` · v${appVersion}` : ''}
    </header>
    <main className={`relative flex-1 min-h-0 overflow-y-auto ${PAGE_X} py-6 grid grid-cols-1 lg:grid-cols-2 gap-10 lg:gap-24 items-center`}>
      <section className="flex flex-col items-start gap-7">
        <div className="animate-splash-rise">
          <AppLogo size="xl" />
        </div>
        <div className="flex flex-col gap-3 animate-splash-rise" style={{ animationDelay: '0.06s' }}>
          <span className="font-mono text-xs font-bold tracking-[0.14em] text-primary">PRIMEIRA VEZ POR AQUI?</span>
          <h1 className="m-0 text-5xl sm:text-7xl font-extrabold tracking-tighter leading-[0.95]">
            Vamos deixar o Hub
            <br />
            do <span className="text-primary">seu jeito</span>.
          </h1>
        </div>
        <p className="m-0 max-w-lg text-lg sm:text-xl leading-relaxed text-muted-foreground animate-splash-rise" style={{ animationDelay: '0.12s' }}>
          Você liga só os módulos que usa, escolhe o visual e confere se o ambiente está pronto para trabalhar.
        </p>
        <div className="flex flex-wrap gap-3 animate-splash-rise" style={{ animationDelay: '0.18s' }}>
          <button
            type="button"
            autoFocus
            onClick={onStartOnboarding}
            className="h-14 px-7 rounded-2xl bg-primary text-primary-foreground text-base font-extrabold flex items-center gap-3 cursor-pointer transition-all shadow-lg shadow-primary/25 hover:-translate-y-0.5 hover:shadow-xl hover:shadow-primary/35"
          >
            Configurar o Hub <ArrowRight className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={onExplore}
            className="h-14 px-6 rounded-2xl border border-border bg-card/60 text-muted-foreground hover:text-foreground hover:border-foreground/30 font-semibold cursor-pointer transition-colors"
          >
            Explorar sozinho
          </button>
        </div>
        <ul className="m-0 p-0 list-none flex flex-col gap-2 animate-splash-rise" style={{ animationDelay: '0.24s' }}>
          {FIRST_RUN_PROMISES.map(({ icon: Icon, text }) => (
            <li key={text} className="flex items-center gap-2.5 text-sm text-muted-foreground">
              <Icon className="w-4 h-4 text-primary shrink-0" aria-hidden="true" /> {text}
            </li>
          ))}
        </ul>
      </section>
      <SplashStepsPanel />
    </main>
  </>
);
