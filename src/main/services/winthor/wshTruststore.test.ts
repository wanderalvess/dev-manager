import fs from 'fs';
import os from 'os';
import path from 'path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { readJksCertificates, readWshCertificate, wshJavaExecutable } from './wshTruststore';

const u32 = (n: number) => {
  const b = Buffer.alloc(4);
  b.writeUInt32BE(n);
  return b;
};
const utf = (s: string) => Buffer.concat([Buffer.from([s.length >> 8, s.length & 255]), Buffer.from(s)]);
const block = (b: Buffer) => Buffer.concat([u32(b.length), b]);
const cert = (der: Buffer) => Buffer.concat([utf('X.509'), block(der)]);
const trusted = (alias: string) => Buffer.concat([u32(2), utf(alias), Buffer.alloc(8), cert(Buffer.from('der'))]);
const privateKey = (alias: string) => Buffer.concat([u32(1), utf(alias), Buffer.alloc(8), block(Buffer.from('chave')), u32(1), cert(Buffer.from('der'))]);
const jks = (...entries: Buffer[]) => Buffer.concat([u32(0xfeedfeed), u32(2), u32(entries.length), ...entries, Buffer.alloc(20)]);

describe('readJksCertificates', () => {
  it('lê os certificados e pula chave privada', () => {
    expect(readJksCertificates(jks(trusted('a'), privateKey('k'), trusted('b')))?.map((c) => c.alias)).toEqual(['a', 'b']);
  });

  it('outro formato ou arquivo cortado: não deu para ler', () => {
    expect(readJksCertificates(Buffer.from('308301ad', 'hex'))).toBeUndefined();
    expect(readJksCertificates(jks(trusted('a')).subarray(0, 25))).toBeUndefined();
  });
});

describe('wshJavaExecutable', () => {
  it('resolve o caminho do serviço e recusa o java do PATH', () => {
    const root = path.resolve('/produtos/wsh');
    expect(wshJavaExecutable(`<executable>${root}/../winthor-jdk/jre/bin/java.exe</executable>`, root)).toBe(path.resolve('/produtos/winthor-jdk/jre/bin/java.exe'));
    expect(wshJavaExecutable('<executable>java</executable>', root)).toBeUndefined();
    expect(wshJavaExecutable('<service/>', root)).toBeUndefined();
  });
});

describe('readWshCertificate', () => {
  let dir: string;
  let cacerts: string;
  beforeEach(() => {
    dir = fs.mkdtempSync(path.join(os.tmpdir(), 'wsh-cert-'));
    cacerts = path.join(dir, 'winthor-jdk', 'jre', 'lib', 'security', 'cacerts');
    fs.mkdirSync(path.dirname(cacerts), { recursive: true });
  });
  afterEach(() => fs.rmSync(dir, { recursive: true, force: true }));

  it('sem o WSH, confere o Java ao lado do WTA e percebe quando o arquivo muda', () => {
    const wta = path.join(dir, 'winthor');
    expect(readWshCertificate(undefined, wta)).toBeUndefined();
    fs.writeFileSync(cacerts, jks(trusted('outro')));
    expect(readWshCertificate(undefined, wta)).toMatchObject({ found: false, cacerts });
    fs.writeFileSync(cacerts, jks(trusted('outro'), trusted('sp01-zeus-ca')));
    expect(readWshCertificate(undefined, wta)).toMatchObject({ found: true, alias: 'sp01-zeus-ca' });
  });
});
