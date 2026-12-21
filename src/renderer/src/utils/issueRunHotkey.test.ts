import { describe, expect, it } from 'vitest';
import type { EvidenceSession } from '../../../shared/evidenceTypes';
import { hotkeyStepNotice, hotkeyStepTarget } from './issueRunHotkey';

const session = (shots: Record<string, boolean>) =>
  ({ id: 's1', steps: Object.entries(shots).map(([id, has]) => ({ id, screenshot: has ? `${id}.png` : undefined })) }) as unknown as EvidenceSession;

describe('hotkeyStepTarget', () => {
  const s = session({ a: false, b: true });

  it('aponta para o passo selecionado do caso aberto', () => {
    expect(hotkeyStepTarget(s, 's1', 'b', false)).toEqual({ sessionId: 's1', stepId: 'b' });
  });

  it('ignora sem sessão, sem passo, passo inexistente, bug aberto ou sessão de outro caso', () => {
    expect(hotkeyStepTarget(null, 's1', 'a', false)).toBeNull();
    expect(hotkeyStepTarget(s, 's1', undefined, false)).toBeNull();
    expect(hotkeyStepTarget(s, 's1', 'zzz', false)).toBeNull();
    expect(hotkeyStepTarget(s, 's1', 'a', true)).toBeNull();
    expect(hotkeyStepTarget(s, 's2', 'a', false)).toBeNull();
  });
});

describe('hotkeyStepNotice', () => {
  it('avisa o erro de captura', () => {
    expect(hotkeyStepNotice({ error: 'sem tela' }, null)).toEqual({ text: 'Não consegui capturar a tela: sem tela', tone: 'error' });
  });

  it('diz capturado no passo sem print e substituído no que já tinha', () => {
    const before = session({ a: false, b: true });
    expect(hotkeyStepNotice({ session: before, stepId: 'a' }, before).text).toBe('Print capturado no passo 1.');
    expect(hotkeyStepNotice({ session: before, stepId: 'b' }, before).text).toBe('Print substituído no passo 2.');
  });

  it('sem estado anterior, usa a posição na sessão nova e não afirma substituição', () => {
    expect(hotkeyStepNotice({ session: session({ a: true, b: true }), stepId: 'b' }, null).text).toBe('Print capturado no passo 2.');
  });
});
