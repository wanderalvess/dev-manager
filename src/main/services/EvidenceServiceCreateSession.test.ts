import fs from 'fs';
import os from 'os';
import path from 'path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { AppSettings } from '../../shared/types';
import { EvidenceService } from './EvidenceService';

describe('EvidenceService.createSession', () => {
  let root: string;
  let evidence: EvidenceService;

  beforeEach(() => {
    root = fs.mkdtempSync(path.join(os.tmpdir(), 'evidence-session-create-'));
    evidence = new EvidenceService({
      rootDir: root,
      getSettings: () => ({}) as AppSettings,
      fetchImpl: fetch,
      renderPdf: async () => Buffer.from('%PDF')
    });
  });

  afterEach(() => {
    vi.restoreAllMocks();
    fs.rmSync(root, { recursive: true, force: true });
  });

  it('removes a partial evidence folder if persisting the new session fails', () => {
    vi.spyOn(fs, 'writeFileSync').mockImplementationOnce(() => {
      throw new Error('falha ao gravar sessão');
    });

    expect(() => evidence.createSession({ task: 'MATCON-123', title: 'Teste da API', kind: 'dev' })).toThrow('falha ao gravar sessão');
    expect(fs.readdirSync(root)).toEqual([]);
  });
});
