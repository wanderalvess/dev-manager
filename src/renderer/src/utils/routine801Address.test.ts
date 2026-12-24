import { describe, expect, it } from 'vitest';
import { resolveRoutine801Address, routine801UrlToSave } from './routine801Address';

describe('resolveRoutine801Address', () => {
  it('sem endereço próprio, usa o das Configurações', () => {
    expect(resolveRoutine801Address({ wtaUrl: 'http://wta:8889/' })).toEqual({ url: 'http://wta:8889', defaultUrl: 'http://wta:8889', isException: false });
  });

  it('mostra a exceção já salva', () => {
    expect(resolveRoutine801Address({ wtaUrl: 'http://a:1', routine801Url: 'http://b:2' })).toEqual({ url: 'http://b:2', defaultUrl: 'http://a:1', isException: true });
  });

  it('o mesmo endereço gravado ao ativar um ambiente não é exceção', () => {
    expect(resolveRoutine801Address({ wtaUrl: 'http://a:1', routine801Url: 'a:1/' }).isException).toBe(false);
  });

  it('nada configurado cai no endereço local', () => {
    expect(resolveRoutine801Address({}).url).toBe('http://localhost:8889');
  });
});

describe('routine801UrlToSave', () => {
  it('grava vazio quando é o padrão ou nada foi digitado', () => {
    expect(routine801UrlToSave(' http://a:1/ ', 'http://a:1')).toBe('');
    expect(routine801UrlToSave('  ', 'http://a:1')).toBe('');
  });

  it('grava a exceção com o protocolo', () => {
    expect(routine801UrlToSave('b:2', 'http://a:1')).toBe('http://b:2');
  });
});
