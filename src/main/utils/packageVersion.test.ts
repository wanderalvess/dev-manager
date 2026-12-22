import fs from 'fs';
import os from 'os';
import path from 'path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { readPackageVersion, UNKNOWN_VERSION } from './packageVersion';

describe('readPackageVersion', () => {
  let dir: string;
  beforeEach(() => { dir = fs.mkdtempSync(path.join(os.tmpdir(), 'package-version-')); });
  afterEach(() => fs.rmSync(dir, { recursive: true, force: true }));

  it('lê a versão do package.json', () => {
    fs.writeFileSync(path.join(dir, 'package.json'), '{"version":"3.2.1"}');
    expect(readPackageVersion(dir)).toBe('3.2.1');
  });

  it.each([['ausente', null], ['inválido', '{'], ['sem versão', '{}']])('com package.json %s devolve a versão desconhecida', (_caso, content) => {
    if (content !== null) fs.writeFileSync(path.join(dir, 'package.json'), content);
    expect(readPackageVersion(dir)).toBe(UNKNOWN_VERSION);
  });
});
