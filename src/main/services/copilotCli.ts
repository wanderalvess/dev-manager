import { execFile } from 'child_process';
import fs from 'fs';
import os from 'os';
import path from 'path';
import type { LlmChatMessage, LlmProviderConfig } from '../../shared/types';
import type { McpServerConfig } from '../../shared/mcpHub';
import { buildCopilotMcpConfig, copilotAllowRules } from '../../shared/copilotMcpConfig';

/** Limite prático da linha de comando do Windows (~32 mil caracteres no total). */
export const COPILOT_PROMPT_MAX = 24000;

const COPILOT_LOADER = ['@github', 'copilot', 'npm-loader.js'];

/**
 * Pastas onde o npm pode ter instalado o Copilot CLI globalmente, na ordem de busca:
 * - `%APPDATA%\npm` (padrão do Windows) e `~/.npm-global` (prefixo comum no Linux/macOS);
 * - `npm_config_prefix`, quando definido;
 * - cada pasta do PATH, como o terminal faz. No Windows o npm põe os pacotes em `<prefixo>\node_modules`
 *   (ex.: Node instalado em `C:\Program Files\node-v22`, com `npm prefix -g` apontando para lá);
 *   no Linux/macOS, em `<prefixo>/lib/node_modules`, com o executável em `<prefixo>/bin`.
 */
export function copilotEntryCandidates(env: NodeJS.ProcessEnv = process.env): string[] {
  const pathVar = env.PATH ?? env.Path ?? '';
  const prefixes = [
    env.APPDATA ? path.join(env.APPDATA, 'npm') : '',
    env.npm_config_prefix ?? '',
    ...pathVar.split(path.delimiter)
  ].filter(Boolean);
  const candidates = [
    ...prefixes.map((dir) => path.join(dir, 'node_modules', ...COPILOT_LOADER)),
    env.HOME ? path.join(env.HOME, '.npm-global', 'lib', 'node_modules', ...COPILOT_LOADER) : '',
    ...pathVar.split(path.delimiter).filter(Boolean).map((dir) => path.join(dir, '..', 'lib', 'node_modules', ...COPILOT_LOADER))
  ].filter(Boolean);
  return [...new Set(candidates)];
}

/** Entry do Copilot CLI instalado por npm. No Windows o .cmd não roda direto pelo Node, então chamamos o entry. */
export function copilotEntry(
  env: NodeJS.ProcessEnv = process.env,
  exists: (p: string) => boolean = fs.existsSync
): string | null {
  return copilotEntryCandidates(env).find((p) => exists(p)) ?? null;
}

/**
 * Comando de console que abre o Copilot numa janela do PowerShell. Não pode ser o process.execPath: o Hub é um programa
 * gráfico, o PowerShell não espera programas gráficos e apagaria os arquivos temporários antes de o Copilot lê-los.
 * Usa o copilot.exe do pacote da plataforma (dentro do pacote ou ao lado dele); sem ele, o Node do PATH.
 */
export function copilotConsoleCommand(entry: string, arch: string = process.arch, exists: (p: string) => boolean = fs.existsSync): string[] {
  const pkgDir = path.dirname(entry);
  const native = `copilot-win32-${arch}`;
  const exe = [path.join(pkgDir, 'node_modules', '@github', native, 'copilot.exe'), path.join(pkgDir, '..', native, 'copilot.exe')].find((p) => exists(p));
  return exe ? [exe] : ['node.exe', entry];
}

const psQuote = (s: string): string => `'${s.replace(/'/g, "''")}'`;

/** Script da janela interativa: lê o prompt, roda o Copilot até ele fechar e só então apaga a pasta temporária. */
export function buildInteractiveScript(opts: { command: readonly string[]; dir: string; configFile: string; promptFile: string; tokenFile?: string; model?: string }): string {
  const model = opts.model && opts.model !== 'auto' ? [psQuote(`--model=${opts.model}`)] : [];
  const call = [...opts.command.map(psQuote), '-i', '$prompt', psQuote(`--additional-mcp-config=@${opts.configFile}`), ...model].join(' ');
  return [
    ...(opts.tokenFile ? [`$env:COPILOT_GITHUB_TOKEN = (Get-Content -Raw ${psQuote(opts.tokenFile)}).Trim()`] : []),
    `$prompt = Get-Content -Raw -Encoding UTF8 ${psQuote(opts.promptFile)}`,
    // O PowerShell 5.1 não escapa aspas ao chamar um .exe: sem isto, um prompt com aspas chega cortado.
    String.raw`$prompt = $prompt -replace '(\\*)"', '$1$1\"' -replace '(\\+)$', '$1$1'`,
    `try { & ${call} }`,
    `finally { Remove-Item -Recurse -Force ${psQuote(opts.dir)} -ErrorAction SilentlyContinue }`
  ].join('\r\n');
}

/** Junta as mensagens num prompt único (o -p não recebe histórico estruturado). */
export function buildCopilotPrompt(messages: LlmChatMessage[]): string {
  return messages
    .map((m) => (m.role === 'system' ? 'Instruções: ' : m.role === 'assistant' ? 'Assistente: ' : 'Usuário: ') + m.content)
    .join('\n\n');
}

/** Argumentos da chamada: sem ferramentas (shell, escrita e URL negados) e sem perguntas ao usuário. */
export function copilotArgs(entry: string, prompt: string, model?: string): string[] {
  const args = [entry, '-p', prompt, '-s', '--output-format=text', '--no-ask-user', '--deny-tool=shell', '--deny-tool=write', '--deny-tool=url'];
  if (model && model !== 'auto') args.push(`--model=${model}`);
  return args;
}

/**
 * Roda o Copilot CLI em modo não interativo e devolve só o texto da resposta.
 * O token opcional da chave vai em COPILOT_GITHUB_TOKEN; sem ele, vale o login da própria CLI.
 */
export function runCopilotCli(provider: LlmProviderConfig, messages: LlmChatMessage[], timeoutMs: number): Promise<string> {
  const prompt = buildCopilotPrompt(messages);
  if (prompt.length > COPILOT_PROMPT_MAX) {
    return Promise.reject(new Error(`Pergunta grande demais para o Copilot CLI (máximo ${COPILOT_PROMPT_MAX} caracteres). Use outro provedor.`));
  }
  const entry = copilotEntry();
  if (!entry) {
    return Promise.reject(new Error('GitHub Copilot CLI não encontrado: o Hub procura o npm-loader.js do @github/copilot em %APPDATA%\\npm, no prefixo do npm e nas pastas do PATH. Instale com: npm install -g @github/copilot'));
  }
  const env: NodeJS.ProcessEnv = { ...process.env, ELECTRON_RUN_AS_NODE: '1' };
  if (provider.apiKey?.trim()) env.COPILOT_GITHUB_TOKEN = provider.apiKey.trim();

  return new Promise<string>((resolve, reject) => {
    execFile(process.execPath, copilotArgs(entry, prompt, provider.model), { env, windowsHide: true, timeout: timeoutMs, maxBuffer: 4 * 1024 * 1024 }, (err, stdout, stderr) => {
      if (err) {
        const detail = String(stderr || err.message || '').trim().slice(0, 300);
        return reject(new Error(`Copilot CLI falhou: ${detail}`));
      }
      const text = String(stdout).trim();
      if (!text) return reject(new Error('Copilot CLI respondeu vazio.'));
      resolve(text);
    });
  });
}

/**
 * Roda um prompt que usa as tools dos servidores MCP do Hub (Jira, Zephyr…).
 * A config dos servidores vai num arquivo temporário (com os segredos) que é apagado logo após a execução.
 * Em -p, pedidos que exigem confirmação manual do MCP são recusados: quem precisa de "Sim, li e autorizo" deve usar o Copilot interativo.
 */
export async function runCopilotWithMcp(
  provider: LlmProviderConfig,
  prompt: string,
  servers: readonly McpServerConfig[],
  timeoutMs: number
): Promise<string> {
  if (prompt.length > COPILOT_PROMPT_MAX) {
    throw new Error(`Prompt grande demais para o Copilot CLI (máximo ${COPILOT_PROMPT_MAX} caracteres).`);
  }
  const entry = copilotEntry();
  if (!entry) throw new Error('GitHub Copilot CLI não encontrado: o Hub procura o npm-loader.js do @github/copilot em %APPDATA%\\npm, no prefixo do npm e nas pastas do PATH. Instale com: npm install -g @github/copilot');
  if (servers.filter((s) => s.enabled).length === 0) throw new Error('Nenhum servidor MCP selecionado.');

  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'hub-mcp-'));
  const configFile = path.join(dir, 'mcp.json');
  try {
    fs.writeFileSync(configFile, JSON.stringify(buildCopilotMcpConfig(servers)), { mode: 0o600 });
    const args = [entry, '-p', prompt, '-s', '--output-format=text', '--no-ask-user', '--deny-tool=shell', '--deny-tool=write', '--deny-tool=url', `--additional-mcp-config=@${configFile}`, ...copilotAllowRules(servers)];
    if (provider.model && provider.model !== 'auto') args.push(`--model=${provider.model}`);
    const env: NodeJS.ProcessEnv = { ...process.env, ELECTRON_RUN_AS_NODE: '1' };
    if (provider.apiKey?.trim()) env.COPILOT_GITHUB_TOKEN = provider.apiKey.trim();
    return await new Promise<string>((resolve, reject) => {
      execFile(process.execPath, args, { env, windowsHide: true, timeout: timeoutMs, maxBuffer: 8 * 1024 * 1024 }, (err, stdout, stderr) => {
        if (err) return reject(new Error(`Copilot CLI falhou: ${String(stderr || err.message).trim().slice(0, 400)}`));
        const text = String(stdout).trim();
        if (!text) return reject(new Error('Copilot CLI respondeu vazio.'));
        resolve(text);
      });
    });
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

/**
 * Abre o Copilot CLI interativo numa janela do PowerShell, já com o prompt e os servidores MCP.
 * Sem liberar tools: cada ação e cada confirmação do Zephyr aparece na janela para você responder.
 * Os arquivos temporários (prompt e config com segredos) são apagados quando a janela fecha.
 */
export function openCopilotInteractive(provider: LlmProviderConfig, prompt: string, servers: readonly McpServerConfig[]): void {
  if (process.platform !== 'win32') throw new Error('O modo interativo abre uma janela do PowerShell e está disponível só no Windows.');
  if (prompt.length > COPILOT_PROMPT_MAX) throw new Error(`Prompt grande demais (máximo ${COPILOT_PROMPT_MAX} caracteres).`);
  const entry = copilotEntry();
  if (!entry) throw new Error('GitHub Copilot CLI não encontrado: o Hub procura o npm-loader.js do @github/copilot em %APPDATA%\\npm, no prefixo do npm e nas pastas do PATH. Instale com: npm install -g @github/copilot');
  if (servers.filter((s) => s.enabled).length === 0) throw new Error('Nenhum servidor MCP selecionado.');

  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'hub-copilot-'));
  const cfg = path.join(dir, 'mcp.json');
  const promptFile = path.join(dir, 'prompt.txt');
  const script = path.join(dir, 'run.ps1');
  const tokenFile = provider.apiKey?.trim() ? path.join(dir, 'token.txt') : undefined;
  if (tokenFile) fs.writeFileSync(tokenFile, provider.apiKey!.trim(), { mode: 0o600 });
  fs.writeFileSync(cfg, JSON.stringify(buildCopilotMcpConfig(servers)), { mode: 0o600 });
  fs.writeFileSync(promptFile, prompt, { encoding: 'utf-8', mode: 0o600 });
  fs.writeFileSync(script, buildInteractiveScript({ command: copilotConsoleCommand(entry), dir, configFile: cfg, promptFile, tokenFile, model: provider.model }), 'utf-8');
  const open = `Start-Process powershell -ArgumentList '-NoExit','-NoProfile','-ExecutionPolicy','Bypass','-File',${psQuote(script)}`;
  execFile('powershell.exe', ['-NoProfile', '-Command', open], { windowsHide: true }, () => undefined);
}
