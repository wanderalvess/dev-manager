import { describe, expect, it, vi } from 'vitest';
import { describeFetchCause, isCertificateErrorCode, trustSystemCertificates, type TlsCaApi } from './systemCa';

function makeApi(stores: Record<string, string[]>): TlsCaApi & { setDefaultCACertificates: ReturnType<typeof vi.fn<(certs: string[]) => void>> } {
  return {
    getCACertificates: (store = 'default') => stores[store] ?? [],
    setDefaultCACertificates: vi.fn<(certs: string[]) => void>()
  };
}

describe('trustSystemCertificates', () => {
  it('soma as CAs do sistema e extras sem duplicar e sem remover as padrão', () => {
    const api = makeApi({ default: ['A', 'B'], system: ['B', 'CORP'], extra: ['X'] });
    const result = trustSystemCertificates(api);
    expect(result).toEqual({ applied: true, added: 2 });
    expect(api.setDefaultCACertificates).toHaveBeenCalledWith(['A', 'B', 'CORP', 'X']);
  });

  it('não chama set quando não há nada novo', () => {
    const api = makeApi({ default: ['A'], system: ['A'] });
    expect(trustSystemCertificates(api).added).toBe(0);
    expect(api.setDefaultCACertificates).not.toHaveBeenCalled();
  });

  it('é no-op quando a API não existe', () => {
    const result = trustSystemCertificates({});
    expect(result.applied).toBe(false);
    expect(result.reason).toMatch(/indisponível/);
  });

  it('ignora store que lança erro', () => {
    const api: TlsCaApi = {
      getCACertificates: (store) => {
        if (store === 'extra') throw new Error('sem extra');
        return store === 'system' ? ['CORP'] : ['A'];
      },
      setDefaultCACertificates: vi.fn()
    };
    expect(trustSystemCertificates(api)).toEqual({ applied: true, added: 1 });
  });
});

describe('helpers de erro', () => {
  it('reconhece códigos de certificado', () => {
    expect(isCertificateErrorCode('SELF_SIGNED_CERT_IN_CHAIN')).toBe(true);
    expect(isCertificateErrorCode('ECONNREFUSED')).toBe(false);
    expect(isCertificateErrorCode(undefined)).toBe(false);
  });

  it('extrai a causa do fetch', () => {
    const err = Object.assign(new TypeError('fetch failed'), { cause: { code: 'ENOTFOUND', message: 'getaddrinfo ENOTFOUND x' } });
    expect(describeFetchCause(err)).toEqual({ code: 'ENOTFOUND', message: 'getaddrinfo ENOTFOUND x' });
    expect(describeFetchCause(new Error('x'))).toEqual({});
  });
});
