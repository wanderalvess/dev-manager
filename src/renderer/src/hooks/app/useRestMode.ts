import { useEffect } from 'react';

/** Minutos sem mexer no app até a tela de início voltar sozinha (modo descanso). 0 = desligado. */
export const REST_STORAGE_KEY = 'devManager:restAfterMinutes';
export const REST_CHANGED_EVENT = 'devManager:restChanged';
export const REST_OPTIONS: readonly number[] = [0, 5, 10, 30];

export const readRestMinutes = (): number => {
  try {
    const n = Number(window.localStorage.getItem(REST_STORAGE_KEY));
    return REST_OPTIONS.includes(n) ? n : 0;
  } catch {
    return 0;
  }
};

export const writeRestMinutes = (minutes: number): void => {
  try {
    window.localStorage.setItem(REST_STORAGE_KEY, String(minutes));
  } catch {
    // Sem localStorage a escolha vale só até fechar o app
  }
  window.dispatchEvent(new Event(REST_CHANGED_EVENT));
};

const ACTIVITY_EVENTS = ['mousemove', 'mousedown', 'keydown', 'wheel', 'touchstart'] as const;

/**
 * Modo descanso: depois de N minutos sem mouse nem teclado, reabre a tela de início (que serve de tela de descanso).
 * Desligado por padrão — quem acompanha log ou console sem mexer no mouse não deve ser interrompido sem ter pedido.
 * A escolha é lida do localStorage e reage ao evento disparado pelo seletor da própria tela de início.
 */
export function useRestMode(isSplashOpen: boolean, openHome: () => void): void {
  useEffect(() => {
    if (isSplashOpen) return;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const arm = () => {
      if (timer) clearTimeout(timer);
      const minutes = readRestMinutes();
      timer = minutes > 0 ? setTimeout(openHome, minutes * 60000) : undefined;
    };
    arm();
    ACTIVITY_EVENTS.forEach((ev) => window.addEventListener(ev, arm, { passive: true }));
    window.addEventListener(REST_CHANGED_EVENT, arm);
    return () => {
      if (timer) clearTimeout(timer);
      ACTIVITY_EVENTS.forEach((ev) => window.removeEventListener(ev, arm));
      window.removeEventListener(REST_CHANGED_EVENT, arm);
    };
  }, [isSplashOpen, openHome]);
}
