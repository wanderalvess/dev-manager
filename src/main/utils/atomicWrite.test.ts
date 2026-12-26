import fs from 'fs';
import os from 'os';
import path from 'path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { describeWriteError, writeFileAtomicSync, writeUserFileSync } from './atomicWrite';

const busy = (code: string) => Object.assign(new Error(code), { code });

describe('describeWriteError', () => {
  it('explica o arquivo ocupado e mantém as outras mensagens', () => {
    expect(describeWriteError(busy('EPERM'))).toContain('Outro programa');
    expect(describeWriteError(new Error('disco cheio'))).toBe('disco cheio');
  });
});

describe('writeFileAtomicSync', () => {
  let dir: string;
  let file: string;
  beforeEach(() => {
    dir = fs.mkdtempSync(path.join(os.tmpdir(), 'hub-atomic-'));
    file = path.join(dir, 'config.json');
    fs.writeFileSync(file, 'antigo');
  });
  afterEach(() => {
    vi.restoreAllMocks();
    fs.rmSync(dir, { recursive: true, force: true });
  });

  it('tenta de novo quando outro processo está com o arquivo aberto', () => {
    const rename = vi.spyOn(fs, 'renameSync');
    rename.mockImplementationOnce(() => { throw busy('EPERM'); }).mockImplementationOnce(() => { throw busy('EBUSY'); });
    writeFileAtomicSync(file, 'novo');
    expect(rename).toHaveBeenCalledTimes(3);
    expect(fs.readFileSync(file, 'utf-8')).toBe('novo');
  });

  it('desiste com o erro original, mantém o arquivo e apaga o temporário', () => {
    vi.spyOn(fs, 'renameSync').mockImplementation(() => { throw busy('EPERM'); });
    expect(() => writeFileAtomicSync(file, 'novo')).toThrow('EPERM');
    expect(fs.readdirSync(dir)).toEqual(['config.json']);
    expect(fs.readFileSync(file, 'utf-8')).toBe('antigo');
  });

  it('não insiste em erro que não passa sozinho', () => {
    const rename = vi.spyOn(fs, 'renameSync').mockImplementation(() => { throw busy('ENOSPC'); });
    expect(() => writeFileAtomicSync(file, 'novo')).toThrow('ENOSPC');
    expect(rename).toHaveBeenCalledTimes(1);
  });

  it('writeUserFileSync diz o que não foi gravado e mantém o arquivo', () => {
    vi.spyOn(fs, 'renameSync').mockImplementation(() => { throw busy('EPERM'); });
    expect(() => writeUserFileSync(file, 'novo', 'a evidência')).toThrow('Não foi possível gravar a evidência. Outro programa');
    expect(fs.readFileSync(file, 'utf-8')).toBe('antigo');
  });
});
