import fs from 'fs';
import os from 'os';
import path from 'path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { customRecordingFolder, saveRecordingFile } from './recordingFile';

const now = new Date(2026, 11, 22, 9, 5, 7);
const data = Buffer.from('video');
let root: string;
let defaultDir: string;

beforeEach(() => {
  root = fs.mkdtempSync(path.join(os.tmpdir(), 'gravacao-'));
  defaultDir = path.join(root, 'padrao');
});
afterEach(() => fs.rmSync(root, { recursive: true, force: true }));

describe('saveRecordingFile', () => {
  it('sem pasta escolhida usa a padrão', () => {
    const r = saveRecordingFile({ data, name: 'Matcon', folder: '', defaultDir, now });
    expect(r).toEqual({ file: path.join(defaultDir, 'Matcon_2026-12-22_090507.webm') });
    expect(fs.readFileSync(r.file)).toEqual(data);
  });

  it('salva na pasta escolhida e não sobrescreve gravação do mesmo segundo', () => {
    const folder = path.join(root, 'minha pasta');
    const first = saveRecordingFile({ data, name: 'a', folder, defaultDir, now });
    const second = saveRecordingFile({ data, name: 'a', folder, defaultDir, now });
    expect(path.dirname(first.file)).toBe(folder);
    expect(path.basename(second.file)).toBe('a_2026-12-22_090507-2.webm');
    expect(fs.existsSync(defaultDir)).toBe(false);
  });

  it('pasta que não dá para usar: salva na padrão e diz o motivo', () => {
    const blocked = path.join(root, 'arquivo');
    fs.writeFileSync(blocked, 'x');
    const r = saveRecordingFile({ data, name: 'a', folder: blocked, defaultDir, now });
    expect(path.dirname(r.file)).toBe(defaultDir);
    expect(r.folderError).toBeTruthy();
  });

  it('recusa gravação vazia', () => {
    expect(() => saveRecordingFile({ data: Buffer.alloc(0), name: 'a', folder: '', defaultDir, now })).toThrow('Gravação vazia');
  });
});

describe('customRecordingFolder', () => {
  it('recusa caminho relativo e de rede', () => {
    expect(() => customRecordingFolder('videos')).toThrow();
    expect(() => customRecordingFolder('\\\\servidor\\videos')).toThrow();
    expect(customRecordingFolder('  ')).toBeNull();
  });
});
