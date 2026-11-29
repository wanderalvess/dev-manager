import { spawn, type ChildProcessWithoutNullStreams, type SpawnOptionsWithoutStdio } from 'child_process';
import { isSafeLocalPath } from '../../utils/security';

export type SpawnFn = (command: string, args: string[], options: SpawnOptionsWithoutStdio) => ChildProcessWithoutNullStreams;

export interface CopilotCliConfig {
  /** Caminho do executável; vazio usa `copilot` do PATH. */
  command?: string;
  /** Modelo (ex.: claude-sonnet-5.5); vazio deixa o padrão do Copilot. */
  model?: string;
  timeoutMs?: number;
}

/** Ferramentas do agente que ficam DESLIGADAS: aqui o Copilot só responde texto, nunca mexe no computador. */
const EXCLUDED_TOOLS = ['bash', 'powershell', 'create', 'edit', 'view', 'apply_patch', 'glob', 'grep', 'task', 'web_fetch', 'skill'];

const MODEL_PATTERN = /^[A-Za-z0-9][A-Za-z0-9._-]{0,63}$/;
// Letras, dígitos, espaço e os separadores comuns de caminho do Windows; sem aspas, &, |, ;, %, ^ ou $ (shell).
const COMMAND_PATTERN = /^[A-Za-z0-9_ ().:\\/-]+$/;
const DEFAULT_TIMEOUT_MS = 120_000;
const MAX_OUTPUT_CHARS = 200_000;

/** Argumentos fixos do modo só-texto. O prompt nunca vai aqui: vai pela entrada padrão. */
export function buildCopilotArgs(model?: string): string[] {
  const args = ['-s', '--no-ask-user', '--no-custom-instructions', '--disable-builtin-mcps', `--excluded-tools=${EXCLUDED_TOOLS.join(',')}`];
  if (model) args.push(`--model=${model}`);
  return args;
}

/** Valida o que vem das configurações antes de executar; devolve a mensagem de erro ou null. */
export function validateCopilotConfig(config: CopilotCliConfig): string | null {
  const command = (config.command ?? '').trim();
  if (command) {
    if (!isSafeLocalPath(command) || !COMMAND_PATTERN.test(command)) {
      return 'Caminho do Copilot CLI inválido: use só letras, números, espaços e separadores de pasta.';
    }
  }
  const model = (config.model ?? '').trim();
  if (model && !MODEL_PATTERN.test(model)) return 'Nome de modelo inválido (use letras, números, ponto, hífen e sublinhado).';
  return null;
}

/** No Windows os atalhos do npm (`copilot.cmd`) só rodam por shell; como os argumentos são fixos e validados, é seguro. */
function needsShell(command: string): boolean {
  return process.platform === 'win32' && (command === 'copilot' || /\.(cmd|bat)$/i.test(command));
}

const NOT_INSTALLED_MESSAGE =
  'Copilot CLI não encontrado. Instale com `npm install -g @github/copilot`, rode `copilot login` e, se preciso, informe o caminho do executável nas configurações.';
// O cmd.exe devolve código 1 ou 9009 e a mensagem na página de código do console (acentos quebrados), então o texto é tolerante.
const NOT_FOUND_TEXT = /reconhecido|recognized|n.o pode encontrar|cannot find the (path|file)|not found/i;

function friendlyFailure(code: number | null, stderr: string): string {
  if (code === 9009 || NOT_FOUND_TEXT.test(stderr)) return NOT_INSTALLED_MESSAGE;
  const detail = stderr.trim().split('\n').slice(-3).join(' ').slice(0, 300);
  if (/login|auth|token|credential|unauthori[sz]ed|not logged/i.test(detail)) {
    return `O Copilot CLI não está autenticado. Rode \`copilot login\` no terminal e tente de novo. (${detail})`;
  }
  return `O Copilot CLI terminou com erro (código ${code ?? 'desconhecido'})${detail ? `: ${detail}` : '.'}`;
}

/**
 * Envia o prompt ao Copilot CLI pela entrada padrão e devolve o texto da resposta. Sem ferramentas do agente, sem perguntas
 * ao usuário e sem instruções do diretório atual. A autenticação é a do próprio CLI (`copilot login` ou token no ambiente).
 */
export function runCopilot(prompt: string, config: CopilotCliConfig = {}, spawnFn: SpawnFn = spawn): Promise<string> {
  const invalid = validateCopilotConfig(config);
  if (invalid) return Promise.reject(new Error(invalid));
  if (!prompt.trim()) return Promise.reject(new Error('A pergunta não pode estar vazia.'));

  const command = (config.command ?? '').trim() || 'copilot';
  const shell = needsShell(command);
  const exe = shell && command.includes(' ') ? `"${command}"` : command;
  const timeoutMs = config.timeoutMs ?? DEFAULT_TIMEOUT_MS;

  return new Promise<string>((resolve, reject) => {
    let child: ChildProcessWithoutNullStreams;
    try {
      child = spawnFn(exe, buildCopilotArgs((config.model ?? '').trim() || undefined), { shell, windowsHide: true });
    } catch (err) {
      reject(new Error(`Não consegui iniciar o Copilot CLI: ${(err as Error).message}`));
      return;
    }

    let stdout = '';
    let stderr = '';
    let settled = false;
    const finish = (fn: () => void): void => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      fn();
    };
    const timer = setTimeout(() => {
      child.kill();
      finish(() => reject(new Error(`O Copilot CLI não respondeu em ${Math.round(timeoutMs / 1000)}s.`)));
    }, timeoutMs);

    child.stdout.on('data', (chunk: Buffer) => {
      if (stdout.length < MAX_OUTPUT_CHARS) stdout += chunk.toString('utf-8');
    });
    child.stderr.on('data', (chunk: Buffer) => {
      stderr += chunk.toString('utf-8');
    });
    child.on('error', (err: NodeJS.ErrnoException) => {
      finish(() =>
        reject(
          new Error(
            err.code === 'ENOENT' ? NOT_INSTALLED_MESSAGE : `Não consegui executar o Copilot CLI: ${err.message}`
          )
        )
      );
    });
    child.on('close', (code: number | null) => {
      finish(() => {
        const text = stdout.trim();
        if (code === 0 && text) resolve(text);
        else if (code === 0) reject(new Error('O Copilot CLI respondeu vazio.'));
        else reject(new Error(friendlyFailure(code, stderr)));
      });
    });

    child.stdin.on('error', () => undefined);
    child.stdin.end(prompt, 'utf-8');
  });
}
