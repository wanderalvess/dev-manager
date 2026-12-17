import { describe, expect, it } from 'vitest';
import { AFTER_CAPTURE_OPTIONS, autoProofKinds } from './evidenceAfterCapture';

describe('autoProofKinds', () => {
  it('abre a prova escolhida, na ordem', () => {
    expect(autoProofKinds('api')).toEqual(['api']);
    expect(autoProofKinds('sql')).toEqual(['sql']);
    expect(autoProofKinds('both')).toEqual(['api', 'sql']);
  });

  it('não abre nada sozinho ao convidar ou ao não sugerir', () => {
    expect(autoProofKinds('ask')).toEqual([]);
    expect(autoProofKinds('off')).toEqual([]);
  });

  it('todo modo tem rótulo e dica', () => {
    expect(AFTER_CAPTURE_OPTIONS.map((o) => o.value)).toEqual(['ask', 'api', 'sql', 'both', 'off']);
    for (const o of AFTER_CAPTURE_OPTIONS) {
      expect(o.label).not.toBe('');
      expect(o.hint).not.toBe('');
    }
  });
});
