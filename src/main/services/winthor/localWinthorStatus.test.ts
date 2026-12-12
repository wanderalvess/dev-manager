import { afterEach, describe, expect, it, vi } from 'vitest';

const execFileMock = vi.hoisted(() => vi.fn());

vi.mock('child_process', () => ({ execFile: execFileMock }));

import { getLocalWinthorStatus } from './localWinthorStatus';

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

describe('getLocalWinthorStatus (Windows)', () => {
  afterEach(() => execFileMock.mockReset());

  it.skipIf(process.platform !== 'win32')(
    'termina o comando do PowerShell com `exit 0`: serviço ausente (ex.: WinThor sem WTA) não pode virar falha de leitura',
    async () => {
      const { commands } = fakePowerShell('{"Name":"winthor-integracao-core","DisplayName":"WSH - Winthor Smart Hub","Status":4}');
      const res = await getLocalWinthorStatus(noSettings);
      expect(res.success).toBe(true);
      expect(commands).toHaveLength(1);
      expect(commands[0]).toMatch(/Get-Service -Name .*ConvertTo-Json -Compress; exit 0$/);
    }
  );

  it.skipIf(process.platform !== 'win32')('sem nenhum serviço do WinThor a leitura responde com sucesso e WTA sem serviço', async () => {
    fakePowerShell('');
    const res = await getLocalWinthorStatus(noSettings);
    expect(res.success).toBe(true);
    if (res.success) expect(res.status.wta.service).toBeUndefined();
  });
});
