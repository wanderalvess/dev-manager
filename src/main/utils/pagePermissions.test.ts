import { describe, expect, it } from 'vitest';
import { isPagePermissionAllowed } from './pagePermissions';

describe('isPagePermissionAllowed', () => {
  it('deixa copiar, mas não ler a área de transferência', () => {
    expect(isPagePermissionAllowed('clipboard-sanitized-write')).toBe(true);
    expect(isPagePermissionAllowed('clipboard-read')).toBe(false);
  });

  it('captura de tela só sem áudio', () => {
    expect(isPagePermissionAllowed('display-capture')).toBe(true);
    expect(isPagePermissionAllowed('media')).toBe(true);
    expect(isPagePermissionAllowed('media', ['video'])).toBe(true);
    expect(isPagePermissionAllowed('media', ['video', 'audio'])).toBe(false);
    expect(isPagePermissionAllowed('media', ['audio'])).toBe(false);
  });

  it('recusa o resto', () => {
    for (const p of ['geolocation', 'notifications', 'midi', 'openExternal', 'fileSystem']) expect(isPagePermissionAllowed(p)).toBe(false);
  });
});
