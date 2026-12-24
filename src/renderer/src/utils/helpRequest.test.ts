import { describe, expect, it } from 'vitest';
import { createHelpRequest, helpRequestSection } from './helpRequest';

describe('helpRequest', () => {
  it('repetir o mesmo pedido gera um novo, para a Ajuda aplicar de novo', () => {
    const first = createHelpRequest('em uso');
    const second = createHelpRequest('em uso');
    expect(first?.text).toBe(second?.text);
    expect(first?.id).not.toBe(second?.id);
  });

  it('com texto abre os problemas; com seção, a seção pedida', () => {
    expect(helpRequestSection(createHelpRequest('breakpoints'))).toBe('faq');
    expect(helpRequestSection(createHelpRequest('', 'about'))).toBe('about');
  });

  it('abrir a Ajuda sem assunto não gera pedido', () => {
    expect(createHelpRequest()).toBeNull();
    expect(helpRequestSection(null)).toBeNull();
  });
});
