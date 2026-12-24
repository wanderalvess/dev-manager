import React, { Suspense, lazy } from 'react';
import { ToastHost } from '../ToastHost';
import { ConfirmHost } from '../ui/ConfirmHost';
import { CornerStack } from '../ui/CornerStack';
import { McpElicitationHost } from '../mcp/McpElicitationHost';
import { UpdateNotifier } from './UpdateNotifier';
import { OnboardingTour } from '../onboarding/OnboardingTour';
import { SplashScreen } from '../onboarding/SplashScreen';
import { OnboardingWizard } from '../onboarding/OnboardingWizard';
import { SupportModal } from '../support/SupportModal';
import { RolePromptModal } from '../onboarding/RolePromptModal';
import type { UserRole } from '../../../../shared/userRole';
import { PageToursPromptModal } from '../onboarding/PageToursPromptModal';
import { TOUR_STORAGE_KEY, type TourStep } from '../onboarding/tourSteps';

// Modal de novidades e histórico de versões do changelog
const WhatsNewModal = lazy(() => import('../WhatsNewModal').then((m) => ({ default: m.WhatsNewModal })));

export interface AppGlobalModalsProps {
  isSplashOpen: boolean;
  isNewUser: boolean;
  /** A tela de início foi reaberta no meio do uso: o botão principal volta em vez de entrar. */
  splashReturning: boolean;
  isWelcomeOpen: boolean;
  isTourOpen: boolean;
  /** Passos do tour global já sem os grupos do Header que sumiram (módulos desligados). */
  tourSteps: TourStep[];
  isPageToursPromptOpen: boolean;
  isWhatsNewOpen: boolean;
  changelogContent: string;
  appVersion: string;
  onSplashStartOnboarding: () => void;
  onSplashExplore: () => void;
  onSplashEnter: () => void;
  /** Cartão da tela de início que leva direto a um módulo */
  onSplashOpenTab: (tab: string) => void;
  onSplashWhatsNew: () => void;
  onFinishWelcome: (wantsTour: boolean) => void;
  onSettingsSaved: () => void;
  onOpenSettings: () => void;
  /** Etapa Ambiente → Começar do zero: Assistente do ambiente em Primeiros passos */
  onOpenInfrFirstSteps: () => void;
  onCloseTour: () => void;
  onClosePageToursPrompt: () => void;
  onCloseWhatsNew: () => void;
  /** Pergunta única do papel (Dev/QA/ambos) — issue #15 */
  isRolePromptOpen: boolean;
  onSelectRole: (role: UserRole) => void;
}

export const AppGlobalModals: React.FC<AppGlobalModalsProps> = ({
  isSplashOpen,
  isNewUser,
  splashReturning,
  isWelcomeOpen,
  isTourOpen,
  tourSteps,
  isPageToursPromptOpen,
  isWhatsNewOpen,
  changelogContent,
  appVersion,
  onSplashStartOnboarding,
  onSplashExplore,
  onSplashEnter,
  onSplashOpenTab,
  onSplashWhatsNew,
  onFinishWelcome,
  onSettingsSaved,
  onOpenSettings,
  onOpenInfrFirstSteps,
  onCloseTour,
  onClosePageToursPrompt,
  onCloseWhatsNew,
  isRolePromptOpen,
  onSelectRole
}) => (
  <>
    <CornerStack>
      <ToastHost />
      <UpdateNotifier hidden={isSplashOpen || isWelcomeOpen} />
    </CornerStack>
    <ConfirmHost />
    <McpElicitationHost />

    <SplashScreen
      isOpen={isSplashOpen}
      isNewUser={isNewUser}
      returning={splashReturning}
      appVersion={appVersion}
      onStartOnboarding={onSplashStartOnboarding}
      onExplore={onSplashExplore}
      onEnter={onSplashEnter}
      onOpenTab={onSplashOpenTab}
      onWhatsNew={onSplashWhatsNew}
    />

    <OnboardingWizard isOpen={isWelcomeOpen} onFinish={onFinishWelcome} onSettingsSaved={onSettingsSaved} onOpenSettings={onOpenSettings} onOpenInfrFirstSteps={onOpenInfrFirstSteps} />

    <OnboardingTour
      steps={tourSteps}
      isOpen={isTourOpen && !isWelcomeOpen && !isSplashOpen}
      onClose={onCloseTour}
      storageKey={TOUR_STORAGE_KEY}
    />

    <PageToursPromptModal isOpen={isPageToursPromptOpen} onSelectChoice={onClosePageToursPrompt} />

    <SupportModal />

    <RolePromptModal isOpen={isRolePromptOpen} onSelect={onSelectRole} />

    {isWhatsNewOpen && !isSplashOpen && changelogContent && (
      <Suspense fallback={null}>
        <WhatsNewModal
          isOpen={isWhatsNewOpen}
          onClose={onCloseWhatsNew}
          changelogContent={changelogContent}
          currentAppVersion={appVersion}
        />
      </Suspense>
    )}
  </>
);
