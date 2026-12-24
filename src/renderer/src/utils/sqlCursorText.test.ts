import { describe, expect, it } from 'vitest';
import { textForCursor } from './sqlCursorText';

describe('inserir o nome da coluna no cursor', () => {
  it('separa do que está antes e do que está depois', () => {
    expect(textForCursor('SELECT', 'FROM T', 'NOME')).toBe(' NOME ');
    expect(textForCursor('SELECT NOME,', '', 'VALOR')).toBe(' VALOR');
    expect(textForCursor('', 'FROM T', 'NOME')).toBe('NOME ');
  });

  it('não põe espaço onde já há um, depois de parêntese ou de apelido', () => {
    expect(textForCursor('SELECT ', ' FROM T', 'NOME')).toBe('NOME');
    expect(textForCursor('MAX(', ')', 'ID')).toBe('ID');
    expect(textForCursor('WHERE P.', ' = 1', 'ID')).toBe('ID');
  });
});
