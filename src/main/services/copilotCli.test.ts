import { execFileSync } from 'child_process';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { describe, expect, it } from 'vitest';
import { buildCopilotPrompt, buildInteractiveScript, copilotConsoleCommand, copilotEntry, copilotArgs, runCopilotCli, COPILOT_PROMPT_MAX } from './copilotCli';

describe('copilotCli', () => {
  it('monta o prompt com papéis e preserva a ordem', () => {
    const p = buildCopilotPrompt([
      { role: 'system', content: 'Seja curto' },
      { role: 'user', content: 'Oi' },
      { role: 'assistant', content: 'Olá' }
    ]);
    expect(p).toBe('Instruções: Seja curto\n\nUsuário: Oi\n\nAssistente: Olá');
  });

  it('nega ferramentas e não pede confirmação; só passa --model quando definido', () => {
    const args = copilotArgs('/x/npm-loader.js', 'oi', 'auto');
    expect(args).toContain('--no-ask-user');
    expect(args).toContain('--deny-tool=shell');
    expect(args).toContain('--deny-tool=write');
    expect(args.some((a) => a.startsWith('--model'))).toBe(false);
    expect(copilotArgs('/x', 'oi', 'claude-haiku-4.5')).toContain('--model=claude-haiku-4.5');
  });

  it('recusa pergunta maior que o limite da linha de comando, sem chamar a CLI', async () => {
    await expect(
      runCopilotCli({ id: '1', name: 'c', provider: 'copilot-cli', model: 'auto', enabled: true }, [{ role: 'user', content: 'x'.repeat(COPILOT_PROMPT_MAX + 1) }], 1000)
    ).rejects.toThrow(/Pergunta grande demais/);
  });

  it('acha o Copilot instalado no prefixo do npm que está no PATH (Node fora de %APPDATA%)', () => {
    // Sem letra de unidade: no Linux o ":" é o separador do PATH.
    const nodeDir = path.join(path.sep, 'Program Files', 'node-v22.22.1');
    const loader = path.join(nodeDir, 'node_modules', '@github', 'copilot', 'npm-loader.js');
    const env = { APPDATA: path.join('C:', 'Users', 'u', 'AppData', 'Roaming'), PATH: [path.join(path.sep, 'Windows'), nodeDir].join(path.delimiter) };
    expect(copilotEntry(env, (p) => p === loader)).toBe(loader);
  });

  it('prefere %APPDATA%\\npm e devolve null quando não acha', () => {
    const appdata = path.join('C:', 'AppData');
    const loader = path.join(appdata, 'npm', 'node_modules', '@github', 'copilot', 'npm-loader.js');
    expect(copilotEntry({ APPDATA: appdata, PATH: '/x' }, (p) => p === loader || p.startsWith('/x'))).toBe(loader);
    expect(copilotEntry({ PATH: '' }, () => false)).toBeNull();
  });
});

describe('Copilot interativo', () => {
  it('usa o copilot.exe de console do pacote e cai para o Node do PATH, nunca o executável do Hub', () => {
    const entry = path.join('npm', '@github', 'copilot', 'npm-loader.js');
    const nested = path.join('npm', '@github', 'copilot', 'node_modules', '@github', 'copilot-win32-x64', 'copilot.exe');
    const sibling = path.join('npm', '@github', 'copilot-win32-x64', 'copilot.exe');
    expect(copilotConsoleCommand(entry, 'x64', (p) => p === nested)).toEqual([nested]);
    expect(copilotConsoleCommand(entry, 'x64', (p) => p === sibling)).toEqual([sibling]);
    expect(copilotConsoleCommand(entry, 'x64', () => false)).toEqual(['node.exe', entry]);
  });

  it.runIf(process.platform === 'win32')('só apaga a pasta depois de o programa ler a configuração, e o prompt chega inteiro', () => {
    const root = fs.mkdtempSync(path.join(os.tmpdir(), 'hub-copilot-test-'));
    try {
      const dir = path.join(root, 'tmp');
      fs.mkdirSync(dir);
      const [configFile, promptFile, script] = ['mcp.json', 'prompt.txt', 'run.ps1'].map((n) => path.join(dir, n));
      const [fake, out] = [path.join(root, 'fake.cjs'), path.join(root, 'out.json')];
      const prompt = 'Bug na "rotina 2030"\nem C:\\pasta "x\\" ação C:\\fim\\';
      fs.writeFileSync(configFile, '{"ok":true}');
      fs.writeFileSync(promptFile, prompt);
      // Lê a configuração com atraso, como o Copilot ao subir.
      fs.writeFileSync(fake, `const fs=require('fs');setTimeout(()=>{const a=process.argv.slice(2);fs.writeFileSync(${JSON.stringify(out)},JSON.stringify({a,cfg:fs.readFileSync(a[2].split('=@')[1],'utf8')}))},700)`);
      fs.writeFileSync(script, buildInteractiveScript({ command: [process.execPath, fake], dir, configFile, promptFile, model: 'auto' }));
      execFileSync('powershell.exe', ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', script], { windowsHide: true });
      const got = JSON.parse(fs.readFileSync(out, 'utf-8'));
      expect(got.a[1]).toBe(prompt);
      expect(got.cfg).toBe('{"ok":true}');
      expect(fs.existsSync(dir)).toBe(false);
    } finally {
      fs.rmSync(root, { recursive: true, force: true });
    }
  }, 30_000);
});
