import { X509Certificate } from 'crypto';
import fs from 'fs';
import path from 'path';
import type { LocalWshCertificate } from '../../../shared/localWinthorEnv';

/** O nome do certificado do time traz "ZEUS" (sp01-ZEUS-CA); o apelido no cacerts é de quem importou. */
const CERT_NAME = /zeus/i;
const JKS_MAGIC = 0xfeedfeed;

/** Certificados confiáveis de um JKS (o cacerts do Java 8). Eles ficam às claras no arquivo: não precisa de senha. */
export function readJksCertificates(data: Buffer): Array<{ alias: string; der: Buffer }> | undefined {
  try {
    if (data.readUInt32BE(0) !== JKS_MAGIC) return undefined;
    const version = data.readUInt32BE(4);
    const count = data.readUInt32BE(8);
    let at = 12;
    const text = () => {
      const size = data.readUInt16BE(at);
      const value = data.toString('utf8', at + 2, at + 2 + size);
      at += 2 + size;
      return value;
    };
    const block = () => {
      const size = data.readUInt32BE(at);
      if (at + 4 + size > data.length) throw new RangeError('JKS cortado');
      const value = data.subarray(at + 4, at + 4 + size);
      at += 4 + size;
      return value;
    };
    const certificate = () => {
      if (version === 2) text(); // tipo ("X.509")
      return block();
    };
    const found: Array<{ alias: string; der: Buffer }> = [];
    for (let i = 0; i < count; i += 1) {
      const tag = data.readUInt32BE(at);
      at += 4;
      const alias = text();
      at += 8; // data de criação
      if (tag === 2) found.push({ alias, der: certificate() });
      else if (tag === 1) {
        // Chave privada: pula a chave e a cadeia dela
        block();
        const chain = data.readUInt32BE(at);
        at += 4;
        for (let c = 0; c < chain; c += 1) certificate();
      } else return undefined;
    }
    return found;
  } catch {
    return undefined;
  }
}

function subjectOf(der: Buffer): { subject: string; validTo?: string } {
  try {
    const cert = new X509Certificate(der);
    return { subject: cert.subject, validTo: cert.validTo };
  } catch {
    return { subject: '' };
  }
}

/** `<executable>` do serviço do WSH (winthor-integracao-core.xml): é o Java que ele usa de verdade. */
export function wshJavaExecutable(xml: string, wshRoot: string): string | undefined {
  const value = /<executable>\s*([^<]+?)\s*<\/executable>/i.exec(xml)?.[1]?.replace(/%BASE%/gi, wshRoot);
  if (!value || value.includes('%') || !/[\\/]/.test(value)) return undefined; // "java" do PATH: não dá para saber qual
  return path.resolve(wshRoot, value);
}

/** Java do WSH instalado ou, sem o WSH, o que o instalador do WTA deixa ao lado e o WSH vai usar. */
function findJavaHome(wshRoot: string | undefined, wtaRoot: string | undefined): string | undefined {
  if (wshRoot) {
    try {
      const java = wshJavaExecutable(fs.readFileSync(path.join(wshRoot, 'winthor-integracao-core.xml'), 'utf-8'), wshRoot);
      return java && path.dirname(path.dirname(java));
    } catch {
      return undefined;
    }
  }
  return wtaRoot && path.join(path.dirname(wtaRoot), 'winthor-jdk', 'jre');
}

let cache: { key: string; value: LocalWshCertificate } | undefined;

/**
 * O certificado dos serviços internos está no Java do WSH? Só leitura, e só relê quando o arquivo muda.
 * undefined: não deu para conferir (Java não encontrado ou cacerts em outro formato).
 */
export function readWshCertificate(wshRoot: string | undefined, wtaRoot: string | undefined, now = Date.now()): LocalWshCertificate | undefined {
  const home = findJavaHome(wshRoot, wtaRoot);
  if (!home) return undefined;
  const cacerts = [path.join(home, 'lib', 'security', 'cacerts'), path.join(home, 'jre', 'lib', 'security', 'cacerts')].find((f) => fs.existsSync(f));
  if (!cacerts) return undefined;
  try {
    const { mtimeMs, size } = fs.statSync(cacerts);
    const key = `${cacerts}|${mtimeMs}|${size}`;
    if (cache?.key !== key) {
      const entries = readJksCertificates(fs.readFileSync(cacerts));
      if (!entries) return undefined;
      const match = entries.map((e) => ({ alias: e.alias, ...subjectOf(e.der) })).filter((e) => CERT_NAME.test(e.alias) || CERT_NAME.test(e.subject));
      // Com mais de um, vale o que vence por último
      match.sort((a, b) => Date.parse(b.validTo ?? '') - Date.parse(a.validTo ?? ''));
      const keytool = path.join(home, 'bin', 'keytool.exe');
      cache = { key, value: { cacerts, keytool: fs.existsSync(keytool) ? keytool : undefined, found: match.length > 0, alias: match[0]?.alias, validTo: match[0]?.validTo } };
    }
    const { value } = cache;
    return { ...value, expired: value.validTo ? Date.parse(value.validTo) < now : undefined };
  } catch {
    return undefined;
  }
}
