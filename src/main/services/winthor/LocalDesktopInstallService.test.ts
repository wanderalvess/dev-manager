import fs from 'fs';
import os from 'os';
import path from 'path';
import zlib from 'zlib';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { LocalDesktopInstallService } from './LocalDesktopInstallService';
import { findOracleClient32 } from './desktopStatus';

type ZipInput = { name: string; data: string; crc?: number };

/** Zip mínimo; `zip64` grava tamanhos e deslocamento só no campo extra, como num pacote acima de 4 GB. */
function makeZip(entries: ZipInput[], zip64 = false): Buffer {
  const parts: Buffer[] = [];
  const index: Buffer[] = [];
  let offset = 0;
  for (const { name, data, crc } of entries) {
    const raw = Buffer.from(data);
    const body = zlib.deflateRawSync(raw);
    const sum = crc ?? zlib.crc32(raw);
    const local = Buffer.alloc(30);
    local.writeUInt32LE(0x04034b50, 0);
    local.writeUInt16LE(name.length, 26);
    const central = Buffer.alloc(46);
    central.writeUInt32LE(0x02014b50, 0);
    central.writeUInt16LE(8, 10);
    central.writeUInt32LE(sum, 16);
    central.writeUInt32LE(zip64 ? 0xffffffff : body.length, 20);
    central.writeUInt32LE(zip64 ? 0xffffffff : raw.length, 24);
    central.writeUInt16LE(name.length, 28);
    central.writeUInt32LE(zip64 ? 0xffffffff : offset, 42);
    let extra = Buffer.alloc(0);
    if (zip64) {
      extra = Buffer.alloc(28);
      extra.writeUInt16LE(1, 0);
      extra.writeUInt16LE(24, 2);
      extra.writeBigUInt64LE(BigInt(raw.length), 4);
      extra.writeBigUInt64LE(BigInt(body.length), 12);
      extra.writeBigUInt64LE(BigInt(offset), 20);
      central.writeUInt16LE(28, 30);
    }
    parts.push(local, Buffer.from(name), body);
    index.push(central, Buffer.from(name), extra);
    offset += 30 + name.length + body.length;
  }
  const dir = Buffer.concat(index);
  const tail: Buffer[] = [];
  if (zip64) {
    const end = Buffer.alloc(56);
    end.writeUInt32LE(0x06064b50, 0);
    end.writeBigUInt64LE(BigInt(dir.length), 40);
    end.writeBigUInt64LE(BigInt(offset), 48);
    const locator = Buffer.alloc(20);
    locator.writeUInt32LE(0x07064b50, 0);
    locator.writeBigUInt64LE(BigInt(offset + dir.length), 8);
    tail.push(end, locator);
  }
  const eocd = Buffer.alloc(22);
  eocd.writeUInt32LE(0x06054b50, 0);
  eocd.writeUInt32LE(zip64 ? 0xffffffff : dir.length, 12);
  eocd.writeUInt32LE(zip64 ? 0xffffffff : offset, 16);
  return Buffer.concat([...parts, dir, ...tail, eocd]);
}

const PACKAGE: ZipInput[] = [
  { name: 'Winthor/Prod/PCINF000.EXE', data: 'menu novo' },
  { name: 'Winthor/Prod/Lib/midas.dll', data: 'midas' },
  { name: 'Winthor/Prod/Lib/pccrip.dll', data: 'pccrip' },
  { name: 'Winthor/Prod/Winthor.ini', data: 'conexao do pacote' },
  { name: 'Winthor/Prod/MOD-003/PCSIS316.PC', data: 'rotina nova' },
  { name: 'Winthor/Spool/lixo.txt', data: 'lixo' }
];

describe('LocalDesktopInstallService', () => {
  let dir: string;
  let target: string;
  let service: LocalDesktopInstallService;
  beforeEach(() => {
    dir = fs.mkdtempSync(path.join(os.tmpdir(), 'winthor-desktop-'));
    target = path.join(dir, 'Winthor');
    service = new LocalDesktopInstallService(target, () => 10 ** 12);
  });
  afterEach(() => fs.rmSync(dir, { recursive: true, force: true }));

  const useZip = (entries = PACKAGE, zip64 = false) => {
    const file = path.join(dir, 'w.zip');
    fs.writeFileSync(file, makeZip(entries, zip64));
    return service.setSource(file);
  };
  const read = (...p: string[]) => fs.readFileSync(path.join(target, ...p), 'utf8');
  const seed = (rel: string, data: string) => {
    const file = path.join(target, rel);
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, data);
  };
  const leftovers = () => fs.readdirSync(target, { recursive: true }).map(String).filter((f) => f.includes('hub-parcial'));

  it.each([false, true])('instala numa máquina limpa só o menu, as bibliotecas e a conexão (zip64: %s)', async (zip64) => {
    expect(await useZip(PACKAGE, zip64)).toEqual({ success: true });
    expect(await service.install(false, () => undefined)).toEqual({ success: true, added: 4, replaced: 0 });
    expect(read('Prod', 'PCINF000.EXE')).toBe('menu novo');
    expect(fs.existsSync(path.join(target, 'Prod', 'MOD-003'))).toBe(false);
    expect(fs.readdirSync(path.join(target, 'Spool'))).toEqual([]);
    expect(leftovers()).toEqual([]);
  });

  it('pasta que já existe mantém rotinas, Winthor.ini e Spool, e guarda o menu antigo', async () => {
    seed('Prod/PCINF000.EXE', 'menu velho');
    seed('Prod/PCINF000.EXE.bak', 'cópia anterior');
    seed('Prod/Lib/midas.dll', 'midas');
    seed('Prod/Winthor.ini', 'minha conexao');
    seed('Prod/MOD-003/PCSIS316.PC', 'minha rotina');
    seed('Spool/meu.txt', 'meu');
    await useZip();
    expect(await service.plan(true)).toMatchObject({ success: true, add: 1, replace: ['Prod\\PCINF000.EXE'], same: 3 });
    expect(read('Prod', 'PCINF000.EXE')).toBe('menu velho');
    expect(await service.install(true, () => undefined)).toEqual({ success: true, added: 1, replaced: 1 });
    expect(read('Prod', 'PCINF000.EXE')).toBe('menu novo');
    expect(read('Prod', 'PCINF000.EXE.bak')).toBe('cópia anterior');
    expect(read('Prod', 'PCINF000.EXE.2.bak')).toBe('menu velho');
    expect(read('Prod', 'Winthor.ini')).toBe('minha conexao');
    expect(read('Prod', 'MOD-003', 'PCSIS316.PC')).toBe('minha rotina');
    expect(read('Spool', 'meu.txt')).toBe('meu');
    // De novo não muda nada
    expect(await service.install(true, () => undefined)).toEqual({ success: true, added: 0, replaced: 0 });
  });

  it('Winthor.ini escolhido à parte vence o do pacote, com cópia do atual', async () => {
    seed('Prod/Winthor.ini', 'antiga');
    const ini = path.join(dir, 'Winthor.ini');
    fs.writeFileSync(ini, 'escolhida');
    await useZip();
    expect(service.setIni(path.join(dir, 'outro.txt')).success).toBe(false);
    expect(service.setIni(ini).success).toBe(true);
    const result = await service.install(false, () => undefined);
    expect(read('Prod', 'Winthor.ini')).toBe('escolhida');
    expect(read('Prod', 'Winthor.ini.bak')).toBe('antiga');
    expect(JSON.stringify([result, service.info()])).not.toContain('escolhida');
  });

  it('aceita a pasta compartilhada, ou a própria Prod', async () => {
    const share = path.join(dir, 'share', 'Winthor');
    for (const { name, data } of PACKAGE) {
      const file = path.join(dir, 'share', name);
      fs.mkdirSync(path.dirname(file), { recursive: true });
      fs.writeFileSync(file, data);
    }
    expect(await service.setSource(share)).toEqual({ success: true });
    expect(await service.setSource(path.join(share, 'Prod'))).toEqual({ success: true });
    expect(await service.install(true, () => undefined)).toMatchObject({ success: true, added: 5 });
  });

  it('recusa pacote sem menu, sem bibliotecas ou incompleto', async () => {
    expect((await useZip(PACKAGE.slice(1))).error).toContain('PCINF000.EXE');
    expect((await useZip(PACKAGE.slice(0, 1))).error).toContain('Prod\\Lib');
    const broken = path.join(dir, 'parcial.zip');
    fs.writeFileSync(broken, makeZip(PACKAGE).subarray(0, 120));
    expect((await service.setSource(broken)).success).toBe(false);
  });

  it('item corrompido não chega ao destino, e o menu atual continua no lugar', async () => {
    seed('Prod/PCINF000.EXE', 'menu velho');
    await useZip([{ ...PACKAGE[0], crc: 1 }, ...PACKAGE.slice(1)]);
    expect((await service.install(false, () => undefined)).success).toBe(false);
    expect(read('Prod', 'PCINF000.EXE')).toBe('menu velho');
    expect(leftovers()).toEqual([]);
  });

  it('arquivo em uso pede para fechar o WinThor e devolve o menu atual ao lugar', async () => {
    seed('Prod/PCINF000.EXE', 'menu velho');
    await useZip();
    const rename = fs.promises.rename;
    const spy = vi.spyOn(fs.promises, 'rename').mockImplementation(async (from, to) => {
      if (String(from).endsWith('.hub-parcial')) throw Object.assign(new Error('busy'), { code: 'EBUSY' });
      return rename(from, to);
    });
    const result = await service.install(false, () => undefined);
    spy.mockRestore();
    expect(result.error).toContain('Feche o WinThor');
    expect(read('Prod', 'PCINF000.EXE')).toBe('menu velho');
    expect(leftovers()).toEqual([]);
  });

  it('caminho que sai da pasta é ignorado', async () => {
    await useZip([...PACKAGE, { name: 'Winthor/Prod/Lib/../../../fora.dll', data: 'x' }]);
    await service.install(true, () => undefined);
    expect(fs.existsSync(path.join(dir, 'fora.dll'))).toBe(false);
  });

  it('sem espaço no disco não começa', async () => {
    service = new LocalDesktopInstallService(target, () => 1000);
    await useZip();
    expect((await service.install(false, () => undefined)).error).toContain('espaço');
    expect(fs.existsSync(target)).toBe(false);
  });

  it('cancelar para entre arquivos e a próxima vez continua', async () => {
    await useZip();
    const result = await service.install(false, (p) => p.done === 1 && service.cancel());
    expect(result).toMatchObject({ success: false, cancelled: true, added: 1 });
    expect(leftovers()).toEqual([]);
    expect(await service.install(false, () => undefined)).toMatchObject({ success: true, added: 3 });
  });
});

describe('findOracleClient32', () => {
  const dll = (dir: string, machine: number) => {
    const b = Buffer.alloc(256);
    b.writeUInt32LE(128, 60);
    b.writeUInt32LE(0x4550, 128);
    b.writeUInt16LE(machine, 132);
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(path.join(dir, 'oci.dll'), b);
  };
  it('só a oci.dll de 32 bits serve ao menu', async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'oci-'));
    const x64 = path.join(dir, 'x64');
    const x86 = path.join(dir, 'x86');
    dll(x64, 0x8664);
    dll(x86, 0x14c);
    const known = () => [{ dir: x64, source: 'path' as const }];
    expect(await findOracleClient32(async () => [], () => [])).toBe('missing');
    expect(await findOracleClient32(async () => [], known)).toBe('only64');
    expect(await findOracleClient32(async () => [x86], known)).toBe('found');
    fs.rmSync(dir, { recursive: true, force: true });
  });
});
