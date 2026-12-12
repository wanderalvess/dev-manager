import tls from 'tls';

type CaStore = 'default' | 'system' | 'extra' | 'bundled';

export interface TlsCaApi {
  getCACertificates?: (store?: CaStore) => string[];
  setDefaultCACertificates?: (certs: string[]) => void;
}

export interface SystemCaResult {
  applied: boolean;
  added: number;
  reason?: string;
}

let alreadyApplied = false;

/**
 * Soma as CAs confiáveis do sistema operacional às do Node. Em redes com inspeção SSL o Windows
 * confia na CA corporativa e o Node não, e todo fetch HTTPS falha com SELF_SIGNED_CERT_IN_CHAIN.
 * Só acrescenta certificados: a validação TLS continua ligada.
 */
export function trustSystemCertificates(api: TlsCaApi = tls as unknown as TlsCaApi): SystemCaResult {
  if (api === (tls as unknown as TlsCaApi) && alreadyApplied) {
    return { applied: true, added: 0, reason: 'já aplicado' };
  }
  if (typeof api.getCACertificates !== 'function' || typeof api.setDefaultCACertificates !== 'function') {
    return { applied: false, added: 0, reason: 'API de certificados indisponível nesta versão do Node' };
  }
  try {
    const base = api.getCACertificates('default');
    const known = new Set(base);
    const extras: string[] = [];
    for (const store of ['system', 'extra'] as const) {
      let certs: string[] = [];
      try {
        certs = api.getCACertificates(store) ?? [];
      } catch {
        certs = [];
      }
      for (const cert of certs) {
        if (!known.has(cert)) {
          known.add(cert);
          extras.push(cert);
        }
      }
    }
    if (extras.length > 0) api.setDefaultCACertificates([...base, ...extras]);
    if (api === (tls as unknown as TlsCaApi)) alreadyApplied = true;
    return { applied: true, added: extras.length };
  } catch (err) {
    return { applied: false, added: 0, reason: err instanceof Error ? err.message : String(err) };
  }
}

const CERT_ERROR_CODES = new Set([
  'SELF_SIGNED_CERT_IN_CHAIN',
  'DEPTH_ZERO_SELF_SIGNED_CERT',
  'UNABLE_TO_GET_ISSUER_CERT_LOCALLY',
  'UNABLE_TO_GET_ISSUER_CERT',
  'UNABLE_TO_VERIFY_LEAF_SIGNATURE',
  'CERT_HAS_EXPIRED',
  'CERT_UNTRUSTED',
  'ERR_TLS_CERT_ALTNAME_INVALID'
]);

export function isCertificateErrorCode(code: unknown): boolean {
  return typeof code === 'string' && CERT_ERROR_CODES.has(code);
}

/** Extrai o código/mensagem da causa real de um "fetch failed" do undici. */
export function describeFetchCause(err: unknown): { code?: string; message?: string } {
  const cause = (err as { cause?: { code?: unknown; message?: unknown } } | null)?.cause;
  if (!cause) return {};
  return {
    code: typeof cause.code === 'string' ? cause.code : undefined,
    message: typeof cause.message === 'string' ? cause.message : undefined
  };
}
