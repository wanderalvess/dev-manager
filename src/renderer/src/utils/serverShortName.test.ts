import { describe, it, expect } from 'vitest';
import { serverShortName } from './serverShortName';

describe('serverShortName', () => {
  it('usa o número do fim para separar ambientes parecidos', () => {
    expect(serverShortName('Homologação 38')).toBe('H38');
    expect(serverShortName('Homologação 39')).toBe('H39');
    expect(serverShortName('srv-app-02')).toBe('S02');
    expect(serverShortName('WTA40')).toBe('W40');
  });

  it('sem número, usa as iniciais ou o começo do nome', () => {
    expect(serverShortName('Banco de testes')).toBe('BD');
    expect(serverShortName('produção')).toBe('PR');
    expect(serverShortName('Área Fiscal')).toBe('ÁF');
  });

  it('nome que é um IP ou só símbolos não quebra', () => {
    expect(serverShortName('10.0.0.15')).toBe('115');
    expect(serverShortName('---')).toBe('?');
  });
});
