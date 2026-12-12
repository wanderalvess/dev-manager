import { describe, expect, it } from 'vitest';
import { getSplashTiming, splashDurationMs } from './splashTiming';
import { SPLASH_BOOT_ITEMS } from './onboardingContent';

const duration = (isNewUser: boolean): number => splashDurationMs(getSplashTiming(isNewUser), SPLASH_BOOT_ITEMS.length);

// Fim das animações da abertura (index.css e SplashIntro): brilho do logo 1,2 s + 1 s; segunda palavra do nome 0,82 + 0,85 s
const LOGO_SHINE_END_MS = 2200;
const TITLE_END_MS = 1700;

describe('getSplashTiming', () => {
  it('mantém a abertura completa para quem é novo', () => {
    expect(getSplashTiming(true)).toEqual({ bootStartMs: 1500, lineMs: 320, holdMs: 500 });
  });

  it('é mais curta para quem já usa o app, sem passar de 3,5 s', () => {
    expect(duration(false)).toBeLessThan(duration(true));
    expect(duration(false)).toBeLessThanOrEqual(3500);
  });

  it('não corta o brilho do logo nem o nome entrando', () => {
    expect(duration(false)).toBeGreaterThanOrEqual(LOGO_SHINE_END_MS + 400);
    expect(duration(false)).toBeGreaterThanOrEqual(TITLE_END_MS + 400);
  });

  it('segura a tela pronta antes de trocar', () => {
    expect(getSplashTiming(false).holdMs).toBeGreaterThanOrEqual(400);
    expect(getSplashTiming(true).holdMs).toBeGreaterThanOrEqual(400);
  });
});
