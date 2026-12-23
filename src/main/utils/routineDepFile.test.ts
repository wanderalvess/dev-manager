import fs from 'fs';
import os from 'os';
import path from 'path';
import zlib from 'zlib';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { findRoutineDep, readZipIndex } from './routineDepFile';

/** Só o índice do zip importa: o conteúdo fica ilegível, como no `.PC` protegido por senha. */
function fakePackage(entries: { name: string; data: Buffer }[]): Buffer {
  const body = Buffer.from('conteudo cifrado');
  const dir = Buffer.concat(
    entries.map(({ name, data }) => {
      const head = Buffer.alloc(46);
      head.writeUInt32LE(0x02014b50, 0);
      head.writeUInt16LE(0x809, 8);
      head.writeUInt32LE(zlib.crc32(data), 16);
      head.writeUInt32LE(data.length, 24);
      head.writeUInt16LE(name.length, 28);
      return Buffer.concat([head, Buffer.from(name, 'latin1')]);
    })
  );
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0);
  end.writeUInt16LE(entries.length, 10);
  end.writeUInt32LE(dir.length, 12);
  end.writeUInt32LE(body.length, 16);
  return Buffer.concat([body, dir, end]);
}

describe('findRoutineDep', () => {
  let root: string;
  let prod: string;
  let spool: string;
  const current = Buffer.from('<rotina>versao nova</rotina>');
  const old = Buffer.from('<rotina>versao velh</rotina>');
  const routine = () => path.join(prod, 'PCSIS4116.PC');

  beforeEach(() => {
    root = fs.mkdtempSync(path.join(os.tmpdir(), 'dep-'));
    prod = path.join(root, 'MOD-041');
    spool = path.join(root, 'spool');
    fs.mkdirSync(prod);
    fs.mkdirSync(path.join(spool, 'AMBIENTE'), { recursive: true });
  });
  afterEach(() => fs.rmSync(root, { recursive: true, force: true }));

  it('lê o índice sem abrir o conteúdo', () => {
    fs.writeFileSync(routine(), fakePackage([{ name: 'PCSIS4116.EXE', data: old }, { name: 'PCSIS4116.DEP', data: current }]));
    expect(readZipIndex(routine())!.map((e) => [e.name, e.size])).toEqual([['PCSIS4116.EXE', old.length], ['PCSIS4116.DEP', current.length]]);
  });

  it('ignora a sobra de outra versão no spool e pega a do pacote instalado', () => {
    fs.writeFileSync(routine(), fakePackage([{ name: 'PCSIS4116.DEP', data: current }]));
    fs.writeFileSync(path.join(spool, 'PCSIS4116.DEP'), old);
    expect(findRoutineDep(routine(), spool)).toEqual({ status: 'missing' });

    fs.writeFileSync(path.join(spool, 'AMBIENTE', 'pcsis4116.dep'), current);
    expect(findRoutineDep(routine(), spool)).toMatchObject({ status: 'found', xml: current.toString() });
  });

  it('pacote sem .DEP não exige nada', () => {
    fs.writeFileSync(routine(), fakePackage([{ name: 'PCSIS4116.EXE', data: old }]));
    expect(findRoutineDep(routine(), spool)).toEqual({ status: 'none' });
  });

  it('só com o .EXE usa o .DEP mais recente; sem nenhum, falta a lista', () => {
    const exe = path.join(prod, 'PCSIS4116.EXE');
    expect(findRoutineDep(exe, spool)).toEqual({ status: 'missing' });
    fs.writeFileSync(path.join(prod, 'PCSIS4116.DEP'), old);
    fs.utimesSync(path.join(prod, 'PCSIS4116.DEP'), 1000, 1000);
    fs.writeFileSync(path.join(spool, 'PCSIS4116.DEP'), current);
    expect(findRoutineDep(exe, spool)).toMatchObject({ xml: current.toString() });
  });
});
