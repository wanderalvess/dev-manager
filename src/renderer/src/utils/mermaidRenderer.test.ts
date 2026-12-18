import { describe, expect, it } from 'vitest';
import { describeMermaidError } from './mermaidRenderer';

describe('describeMermaidError', () => {
  it('traduz o erro de sintaxe e usa só a primeira linha', () => {
    expect(describeMermaidError('Parse error on line 3:\n...A -->\n---^\nExpecting ...')).toBe('erro de sintaxe na linha 3');
  });

  it('mantém outras mensagens sem o dois-pontos final', () => {
    expect(describeMermaidError('No diagram type detected matching given configuration for text: foo:')).toBe(
      'No diagram type detected matching given configuration for text: foo'
    );
  });

  it('não devolve texto vazio', () => {
    expect(describeMermaidError('')).toBe('erro desconhecido');
  });
});
