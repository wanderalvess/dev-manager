import React, { useEffect, useMemo, useState } from 'react';
import { LAYER } from '../ui/layers';
import { Modal } from '../ui/Modal';
import { SPLASH_BOOT_ITEMS } from './onboardingContent';
import { SPLASH_EXIT_MS, getSplashTiming } from './splashTiming';
import { useSplashClock } from './splash/useSplashClock';
import { SplashIntro } from './splash/SplashIntro';
import { SplashFirstRun } from './splash/SplashFirstRun';
import { StartHome } from './splash/StartHome';
import { IsoLattice } from './splash/IsoCube';
import { useStartScreenData } from './splash/useStartScreenData';
import { extractVersionHighlights } from '../../utils/changelogUtils';
import changelogRaw from '../../../../../CHANGELOG.md?raw';

interface SplashScreenProps {
  isOpen: boolean;
  /** Primeira vez no app: termina oferecendo o onboarding em vez de entrar direto. */
  isNewUser: boolean;
  /** Tela de início reaberta no meio do uso (botão Início ou descanso): o botão principal volta em vez de entrar. */
  returning?: boolean;
  appVersion: string;
  onStartOnboarding: () => void;
  onExplore: () => void;
  onEnter: () => void;
  /** Cartão da tela de início que leva direto a um módulo */
  onOpenTab: (tab: string) => void;
  onWhatsNew: () => void;
}

/** A cena da abertura: fora de cena, rodando, ou saindo por cima da tela seguinte. */
type IntroPhase = 'off' | 'on' | 'leaving';

export const SplashScreen: React.FC<SplashScreenProps> = ({
  isOpen,
  isNewUser,
  returning = false,
  appVersion,
  onStartOnboarding,
  onExplore,
  onEnter,
  onOpenTab,
  onWhatsNew
}) => {
  const { painted, completed, done, skip } = useSplashClock(isOpen, isNewUser, SPLASH_BOOT_ITEMS.length, returning && !isNewUser);
  const news = useMemo(() => extractVersionHighlights(changelogRaw, appVersion), [appVersion]);
  const start = useStartScreenData(isOpen && !isNewUser);
  const [intro, setIntro] = useState<IntroPhase>('off');

  // A cena só entra quando a abertura roda de verdade: reaberta no meio do uso ou com movimento reduzido, o relógio já
  // nasce pronto e a tela seguinte aparece direto.
  useEffect(() => {
    if (!isOpen) setIntro('off');
    else if (painted && !done) setIntro('on');
    else if (done) setIntro((phase) => (phase === 'on' ? 'leaving' : phase));
  }, [isOpen, painted, done]);

  // Rede de segurança: se o fim da animação de saída não chegar, a cena não fica presa por cima da tela
  useEffect(() => {
    if (intro !== 'leaving') return;
    const timer = setTimeout(() => setIntro('off'), SPLASH_EXIT_MS + 300);
    return () => clearTimeout(timer);
  }, [intro]);

  // Quem já usa o app fica na tela de início até entrar (clique em Entrar ou Enter); nada fecha sozinho
  const home = done && !isNewUser;
  const showNews = home && news !== null && news.items.length > 0;

  return (
    <Modal
      open={isOpen}
      onClose={done ? (isNewUser ? onExplore : onEnter) : skip}
      bare
      closeOnBackdrop={false}
      zIndexClass={LAYER.home}
      ariaLabel="Abertura do Hub Manager"
      panelClassName="fixed inset-0 bg-background text-foreground overflow-hidden select-none flex flex-col"
    >
      {/* Fundo da tela de início. Em janela estreita, sem a colmeia, a malha de cubos fica no canto. A faixa do topo arrasta */}
      {home && (
        <>
          <div aria-hidden="true" className="start-home-bg pointer-events-none absolute inset-0" />
          <div aria-hidden="true" className="start-home-lattice pointer-events-none absolute left-0 bottom-0 min-[75rem]:hidden">
            <IsoLattice cols={22} rows={8} />
          </div>
          <div aria-hidden="true" className="start-drag-strip absolute inset-x-0 top-0 h-3" />
        </>
      )}
      {/* Fundo do primeiro acesso: a mesma malha, parada (a abertura tem a sua própria) */}
      {done && !home && (
        <div aria-hidden="true" className="start-home-lattice pointer-events-none absolute left-0 bottom-0">
          <IsoLattice cols={22} rows={8} />
        </div>
      )}

      {done &&
        (home ? (
          <main className="relative flex-1 min-h-0 overflow-y-auto flex flex-col px-4 xl:px-5 2xl:px-6 py-5 [@media(max-height:800px)]:py-4">
            <StartHome
              data={start}
              news={showNews ? news : null}
              appVersion={appVersion}
              returning={returning}
              handoff={intro !== 'off'}
              onEnter={onEnter}
              onOpenTab={onOpenTab}
              onWhatsNew={onWhatsNew}
            />
          </main>
        ) : (
          <SplashFirstRun appVersion={appVersion} onStartOnboarding={onStartOnboarding} onExplore={onExplore} />
        ))}

      {intro !== 'off' && (
        <SplashIntro
          completed={completed}
          lineMs={getSplashTiming(isNewUser).lineMs}
          leaving={intro === 'leaving'}
          appVersion={appVersion}
          onSkip={skip}
          onGone={() => setIntro('off')}
        />
      )}
    </Modal>
  );
};
