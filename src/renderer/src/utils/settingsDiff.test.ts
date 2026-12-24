import { describe, expect, it } from 'vitest';
import { countChangedSettingsKeys, mergeFromDisk, pickChangedSettings } from './settingsDiff';

interface Sample {
  a?: number | null;
  b?: string;
  c?: number[];
  d?: Record<string, number>;
}

describe('pickChangedSettings', () => {
  it('manda só as chaves editadas', () => {
    const saved: Sample = { a: 1, b: 'x', c: [1] };
    expect(pickChangedSettings<Sample>(saved, { a: 1, b: 'y', c: [1] })).toEqual({ b: 'y' });
    expect(pickChangedSettings<Sample>(saved, { ...saved })).toEqual({});
  });

  it('chave removida do rascunho vai com o vazio do mesmo tipo, para sobreviver ao JSON', () => {
    const saved: Sample = { a: 1, b: 'x', c: [1], d: { z: 1 } };
    expect(pickChangedSettings<Sample>(saved, {})).toEqual({ a: null, b: '', c: [], d: {} });
  });
});

describe('mergeFromDisk', () => {
  it('atualiza o que não foi editado e mantém o que foi', () => {
    const base: Sample = { a: 1, b: 'x', c: [1] };
    expect(mergeFromDisk<Sample>({ a: 1, b: 'meu', c: [1] }, base, { a: 2, b: 'de fora', c: [1, 2] })).toEqual({ a: 2, b: 'meu', c: [1, 2] });
  });

  it('chave que surgiu no disco entra; chave que a pessoa apagou continua apagada', () => {
    expect(mergeFromDisk<Sample>({ a: 1 }, { a: 1, b: 'x' }, { a: 1, b: 'x', c: [3] })).toEqual({ a: 1, c: [3] });
  });

  it('depois de salvar, o que foi editado durante a gravação continua pendente', () => {
    const sent: Sample = { a: 2, b: 'x' };
    const duringSave: Sample = { a: 2, b: 'y' };
    expect(mergeFromDisk(duringSave, sent, { a: 2, b: 'x' } as Sample)).toEqual({ a: 2, b: 'y' });
  });
});

describe('countChangedSettingsKeys', () => {
  it('é zero quando nada mudou', () => {
    expect(countChangedSettingsKeys({ a: 1, b: [1, 2] }, { a: 1, b: [1, 2] })).toBe(0);
  });

  it('conta cada chave alterada uma vez, inclusive listas e objetos', () => {
    expect(countChangedSettingsKeys({ a: 1, b: [1], c: { x: 1 } }, { a: 2, b: [1, 2], c: { x: 2 } })).toBe(3);
  });

  it('conta chave nova e chave removida', () => {
    expect(countChangedSettingsKeys({ a: 1 }, { b: 1 })).toBe(2);
  });

  it('ignora chave ausente de um lado e undefined do outro', () => {
    expect(countChangedSettingsKeys({ a: 1 }, { a: 1, b: undefined })).toBe(0);
  });
});
