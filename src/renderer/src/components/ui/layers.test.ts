import { describe, expect, it } from 'vitest';
import { LAYER } from './layers';

const level = (name: keyof typeof LAYER) => Number(LAYER[name].replace('z-', ''));

describe('LAYER', () => {
  it('confirmação fica acima de todo modal, e o aviso rápido acima da confirmação', () => {
    const modals = (Object.keys(LAYER) as (keyof typeof LAYER)[]).filter((name) => name !== 'confirm' && name !== 'toast');
    for (const name of modals) expect(level('confirm')).toBeGreaterThan(level(name));
    expect(level('toast')).toBeGreaterThan(level('confirm'));
  });
});
