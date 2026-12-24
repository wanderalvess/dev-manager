import { describe, expect, it } from 'vitest';
import { APP_PAGES } from '../../utils/appPages';
import { getKeyboardShortcuts } from './keyboardShortcuts';

describe('getKeyboardShortcuts', () => {
  const shortcuts = getKeyboardShortcuts(8888);

  it('traz a tela de início e todas as telas com atalho, sem repetir tecla', () => {
    const keys = shortcuts.map((s) => s.key);
    expect(keys).toContain('Alt + I');
    for (const page of APP_PAGES.filter((p) => p.shortcut)) {
      expect(shortcuts.find((s) => s.desc === `Abrir ${page.label}`)?.key.replaceAll(' ', '')).toBe(page.shortcut);
    }
    expect(new Set(keys).size).toBe(keys.length);
  });

  it('mostra a porta de debug configurada', () => {
    expect(shortcuts.find((s) => s.key === 'Shift + F9')?.desc).toContain(':8888');
  });
});
