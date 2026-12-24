import fs from 'fs';
import os from 'os';
import path from 'path';
import { afterAll } from 'vitest';

// Roda antes de cada arquivo de teste (test.setupFiles no vite.config.ts). Sem isto, um `new ConfigService()` num teste
// lê e grava o config.json real de quem está desenvolvendo: o histórico de deploy era trocado por execuções falsas.
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'hub-test-'));
process.env.APPDATA = dir;
delete process.env.CONFIG_DIR;

afterAll(() => fs.rmSync(dir, { recursive: true, force: true, maxRetries: 3 }));
