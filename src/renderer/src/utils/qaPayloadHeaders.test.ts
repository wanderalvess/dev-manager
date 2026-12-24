import { describe, expect, it } from 'vitest';
import { headersTextForStorage, isSensitiveHeader, isValidJson, parseStoredApiPayloadConfig, serializeApiPayloadConfig } from './qaPayloadHeaders';

describe('qaPayloadHeaders', () => {
  it('reconhece os cabeçalhos com credencial', () => {
    for (const name of ['Authorization', 'authorization', 'Proxy-Authorization', 'Cookie', 'X-Api-Key', 'apikey', 'X-Access-Token', 'X-CSRF-Token', 'Client-Secret'])
      expect(isSensitiveHeader(name)).toBe(true);
    for (const name of ['Accept', 'Content-Type', 'X-Filial', 'Accept-Language']) expect(isSensitiveHeader(name)).toBe(false);
  });

  it('guarda só os cabeçalhos sem credencial', () => {
    expect(JSON.parse(headersTextForStorage('{"Authorization":"Bearer abc","X-Filial":"1"}'))).toEqual({ 'X-Filial': '1' });
    expect(headersTextForStorage('{"Authorization":"Bearer abc"}')).toBe('');
  });

  it('texto que não é objeto JSON não é guardado', () => {
    expect(headersTextForStorage('Authorization: Bearer abc')).toBe('');
    expect(headersTextForStorage('["Bearer abc"]')).toBe('');
    expect(headersTextForStorage('')).toBe('');
  });

  it('o que vai para o disco e o que volta dele não têm o token', () => {
    const config = { url: 'http://x', method: 'POST' as const, headersText: '{"X-Api-Key":"segredo","Accept":"a"}', jsonPath: 'data' };
    expect(serializeApiPayloadConfig(config)).not.toContain('segredo');
    const old = parseStoredApiPayloadConfig(JSON.stringify(config));
    expect(old).toMatchObject({ url: 'http://x', method: 'POST', jsonPath: 'data' });
    expect(JSON.stringify(old)).not.toContain('segredo');
    expect(parseStoredApiPayloadConfig(null)).toBeNull();
    expect(parseStoredApiPayloadConfig('{quebrado')).toBeNull();
  });

  it('isValidJson só aceita o que o JSON.parse aceita', () => {
    expect(isValidJson('{"a":1}')).toBe(true);
    expect(isValidJson('<html>')).toBe(false);
    expect(isValidJson('')).toBe(false);
  });
});
