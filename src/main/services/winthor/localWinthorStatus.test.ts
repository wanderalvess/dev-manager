import { afterEach, describe, expect, it, vi } from 'vitest';

const execFileMock = vi.hoisted(() => vi.fn());

vi.mock('child_process', () => ({ execFile: execFileMock }));

import fs from 'fs';
import os from 'os';
import path from 'path';
import { getLocalWinthorStatus, readRoutineServices, readWtaDbFile } from './localWinthorStatus';

type ExecCallback = (err: Error | null, result?: { stdout: string; stderr: string }) => void;

/** Simula o `powershell.exe`: devolve o JSON do Get-Service e guarda a linha de comando recebida. */
function fakePowerShell(stdout: string): { commands: string[] } {
  const commands: string[] = [];
  execFileMock.mockImplementation((_file: string, args: string[], _opts: unknown, cb: ExecCallback) => {
    commands.push(args[args.length - 1]);
    cb(null, { stdout, stderr: '' });
  });
  return { commands };
}

/** Sem pasta do Karaf configurada: a leitura cai na pasta padrão do instalador, que pode nem existir. */
const noSettings = {} as Parameters<typeof getLocalWinthorStatus>[0];

describe('readWtaDbFile', () => {
  it('lê o banco do etc do WTA e devolve undefined sem o arquivo', () => {
    const root = fs.mkdtempSync(path.join(os.tmpdir(), 'wta-core-'));
    try {
      expect(readWtaDbFile(root)).toBeUndefined();
      fs.mkdirSync(path.join(root, 'etc'));
      fs.writeFileSync(
        path.join(root, 'etc', 'br.com.pcsist.winthor.core.data.json'),
        JSON.stringify([{ vendor: 'oracle', hostname: 'h', port: 1538, dbusername: 'U', dbpassword: 'cifrada', schema: 'S' }])
      );
      expect(readWtaDbFile(root)).toEqual({ host: 'h', port: 1538, service: 'S', user: 'U' });
    } finally {
      fs.rmSync(root, { recursive: true, force: true });
    }
  });
});

describe('getLocalWinthorStatus (Windows)', () => {
  afterEach(() => execFileMock.mockReset());

  it.skipIf(process.platform !== 'win32')(
    'termina o comando do PowerShell com `exit 0`: serviço ausente (ex.: WinThor sem WTA) não pode virar falha de leitura',
    async () => {
      const { commands } = fakePowerShell('{"Name":"winthor-integracao-core","DisplayName":"WSH - Winthor Smart Hub","Status":4}');
      const res = await getLocalWinthorStatus(noSettings);
      expect(res.success).toBe(true);
      expect(commands).toHaveLength(1);
      expect(commands[0]).toMatch(/Get-Service -Name .*ConvertTo-Json -Compress; exit 0 \} catch \{.*exit 1 \}$/);
    }
  );

  it.skipIf(process.platform !== 'win32')('sem nenhum serviço do WinThor a leitura responde com sucesso e WTA sem serviço', async () => {
    fakePowerShell('');
    const res = await getLocalWinthorStatus(noSettings);
    expect(res.success).toBe(true);
    if (res.success) expect(res.status.wta.service).toBeUndefined();
  });
});

describe('readRoutineServices', () => {
  it('sem data/downloads não dá para conferir; com ela, versões em ordem e o que falta vazio', () => {
    const root = fs.mkdtempSync(path.join(os.tmpdir(), 'wta-801-'));
    try {
      expect(readRoutineServices(root)).toBeUndefined();
      const base = path.join(root, 'data', 'downloads', 'br', 'com', 'pcsist', 'winthor', 'rotina', 'winthor-integracao-2650-features');
      for (const v of ['1.38.10.1', '1.38.7.23', 'resolver-status.properties']) fs.mkdirSync(path.join(base, v), { recursive: true });
      expect(readRoutineServices(root)).toEqual([
        { name: 'winthor-integracao-2650', versions: ['1.38.7.23', '1.38.10.1'] },
        { name: 'winthor-integracao-config', versions: [] },
        { name: 'winthor-integracao-2660', optional: true, versions: [] }
      ]);
    } finally {
      fs.rmSync(root, { recursive: true, force: true });
    }
  });
});
