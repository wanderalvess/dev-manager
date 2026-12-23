import { execFile } from 'child_process';
import util from 'util';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';

export const execFileAsync = util.promisify(execFile);

/**
 * Valida se uma string é um nome de serviço ou processo seguro (sem metacaracteres de shell ou quebra de linha).
 */
export function isValidIdentifier(name: string): boolean {
  if (!name || typeof name !== 'string') return false;
  return /^[a-zA-Z0-9_\-. ]+$/.test(name.trim());
}

/**
 * Valida se uma string é um identificador SQL seguro (nome de coluna): letras, dígitos,
 * underscore e $ (comum em colunas Oracle), sem ponto — usado para montar INSERT/UPDATE/DELETE
 * dinâmicos a partir da UI sem abrir brecha de injection via nome de coluna.
 */
export function isValidSqlIdentifier(name: string): boolean {
  if (!name || typeof name !== 'string') return false;
  return /^[a-zA-Z_][a-zA-Z0-9_$]*$/.test(name.trim());
}

/**
 * Como isValidSqlIdentifier, mas aceita um único "schema.tabela" (formato usado pelo Postgres
 * na listagem de tabelas do DB Studio).
 */
export function isValidSqlTableName(name: string): boolean {
  if (!name || typeof name !== 'string') return false;
  const trimmed = name.trim();
  const parts = trimmed.split('.');
  if (parts.length > 2) return false;
  return parts.every((part) => isValidSqlIdentifier(part));
}

/**
 * Endereços de metadados de nuvem (link-local 169.254.0.0/16, AWS IPv6, GCP). Servem credenciais da máquina a quem
 * conseguir fazer o app requisitá-los (SSRF); nenhum fluxo legítimo do Hub Manager precisa deles.
 * O `URL` já normaliza formas alternativas de IPv4 (decimal, hex) para a forma pontuada.
 */
function isCloudMetadataHost(hostname: string): boolean {
  const host = hostname.toLowerCase().replace(/^\[|\]$/g, '');
  let unmapped = host.startsWith('::ffff:') ? host.slice('::ffff:'.length) : host;
  // O URL reescreve IPv4 mapeado em IPv6 como dois grupos hex (::ffff:a9fe:a9fe): volta para a forma pontuada
  const hexPair = unmapped.match(/^([0-9a-f]{1,4}):([0-9a-f]{1,4})$/);
  if (hexPair) {
    const hi = parseInt(hexPair[1], 16);
    const lo = parseInt(hexPair[2], 16);
    unmapped = `${hi >> 8}.${hi & 255}.${lo >> 8}.${lo & 255}`;
  }
  return (
    /^169\.254\.\d{1,3}\.\d{1,3}$/.test(unmapped) ||
    host === 'fd00:ec2::254' ||
    host === 'metadata.google.internal' ||
    host === 'metadata'
  );
}

/**
 * Valida se uma URL utiliza protocolo http:// ou https:// e não aponta para endpoint de metadados de nuvem.
 */
export function isSafeUrl(url: string): boolean {
  if (!url || typeof url !== 'string') return false;
  try {
    const parsed = new URL(url);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return false;
    return !isCloudMetadataHost(parsed.hostname);
  } catch {
    return false;
  }
}

/**
 * Indica se o endereço remoto de um socket é a própria máquina (IPv4 127.0.0.0/8, IPv6 ::1 ou
 * IPv4 mapeado em IPv6). Para rotas que só devem atender processos locais mesmo quando o servidor
 * escuta em todas as interfaces (ex.: Docker).
 */
export function isLoopbackAddress(address: string | undefined): boolean {
  if (!address) return false;
  const normalized = address.startsWith('::ffff:') ? address.slice('::ffff:'.length) : address;
  return normalized === '::1' || /^127\.\d{1,3}\.\d{1,3}\.\d{1,3}$/.test(normalized);
}

/**
 * Valida se um comando destinado ao Karaf OSGi é seguro (sem quebras de linha ou encadeamento de shell).
 */
export function isSafeKarafCommand(command: string): boolean {
  if (!command || typeof command !== 'string') return false;
  const trimmed = command.trim();
  if (!trimmed || trimmed.length > 1000) return false;
  // Bloqueia quebras de linha e operadores de encadeamento de shell
  if (/[\r\n;&|<>`$]/.test(trimmed)) return false;
  return true;
}

// Pipe do próprio shell do Karaf (`feature:repo-list | grep termo`): só o formato `<comando> | grep [flags] <termo>`,
// com termo sem espaço, aspas nem metacaractere. Qualquer outro `|` continua bloqueado.
const KARAF_GREP_PIPE = /^(?<head>[^|]+?)\s*\|\s*grep(?:\s+-[A-Za-z]+)*\s+[A-Za-z0-9_.:*/@=+,-]+$/;

/**
 * Como `isSafeKarafCommand`, mas aceita também o filtro `| grep termo` no fim do comando. Use só onde o comando
 * vai inteiro para o shell do Karaf (diagnósticos e prompt); nomes e versões continuam em `isSafeKarafCommand`.
 */
export function isSafeKarafShellCommand(command: string): boolean {
  if (isSafeKarafCommand(command)) return true;
  if (!command || typeof command !== 'string') return false;
  const trimmed = command.trim();
  if (trimmed.length > 1000) return false;
  const head = KARAF_GREP_PIPE.exec(trimmed)?.groups?.head;
  return head !== undefined && isSafeKarafCommand(head);
}

/**
 * Valida se uma tag/referência de imagem Docker é segura (sem metacaracteres de shell).
 * Aceita registry/namespace/repo:tag (ex: meuregistro.com:5000/ns/app:1.0.0).
 */
export function isSafeDockerImageTag(tag: string): boolean {
  if (!tag || typeof tag !== 'string') return false;
  const trimmed = tag.trim();
  if (!trimmed || trimmed.length > 256) return false;
  return /^[a-zA-Z0-9][a-zA-Z0-9_.\-/:]*$/.test(trimmed);
}

/**
 * Valida se um caminho é local e seguro (rejeitando caminhos de rede UNC \\servidor\share e bytes nulos).
 */
export function isSafeLocalPath(targetPath: string): boolean {
  if (!targetPath || typeof targetPath !== 'string') return false;
  if (targetPath.includes('\0')) return false;
  const trimmed = targetPath.trim();
  // Bloqueia caminhos UNC de rede no Windows
  if (trimmed.startsWith('\\\\') || trimmed.startsWith('//')) return false;
  return true;
}

/** Extensões aceitas como arquivo de log (inclui rotação: karaf.log.1). */
const LOG_FILE_PATTERN = /\.(log|out|err|txt|trace)(\.\d+)?$/i;

/**
 * Só arquivos com extensão de log podem ser zerados pelo Cockpit — impede que um caminho
 * qualquer (ex.: o config.json) seja truncado pelas telas, pela API REST ou pelo MCP.
 */
export function isLogFilePath(targetPath: string): boolean {
  return isSafeLocalPath(targetPath) && LOG_FILE_PATTERN.test(targetPath.trim());
}

/**
 * Indica se `targetPath` é o próprio `dir` ou está dentro dele (sem enganar por prefixo:
 * "C:\app-evil" não está dentro de "C:\app"). Resolve `..` antes de comparar.
 */
export function isInsideDir(targetPath: string, dir: string): boolean {
  if (!isSafeLocalPath(targetPath) || !dir) return false;
  const norm = (p: string) => {
    const resolved = path.normalize(path.resolve(p));
    return process.platform === 'win32' ? resolved.toLowerCase() : resolved;
  };
  const target = norm(targetPath);
  const base = norm(dir);
  return target === base || target.startsWith(base + path.sep);
}

/**
 * Valida se o caminho informado existe e está dentro de um diretório base permitido.
 */
export function isSafePath(targetPath: string, allowedBaseDir?: string): boolean {
  if (!isSafeLocalPath(targetPath)) return false;
  try {
    const normalizedTarget = path.normalize(path.resolve(targetPath));
    if (allowedBaseDir) {
      const normalizedBase = path.normalize(path.resolve(allowedBaseDir));
      const targetCheck = process.platform === 'win32' ? normalizedTarget.toLowerCase() : normalizedTarget;
      const baseCheck = process.platform === 'win32' ? normalizedBase.toLowerCase() : normalizedBase;
      // Exige que o alvo seja o próprio diretório base ou esteja dentro dele (com separador),
      // evitando que "C:\...\projects-evil" passe no prefixo de "C:\...\projects".
      return targetCheck === baseCheck || targetCheck.startsWith(baseCheck + path.sep);
    }
    return fs.existsSync(normalizedTarget);
  } catch {
    return false;
  }
}

/**
 * Indica se uma URL `file://` aponta exatamente para `filePath`. Usada para a janela do app só navegar para o
 * próprio `index.html`: um `.html` qualquer do disco (arrastado para a janela, por exemplo) carregaria com a
 * ponte do preload e poderia chamar tudo o que a interface chama.
 */
export function isSameLocalFile(url: string, filePath: string): boolean {
  try {
    const parsed = new URL(url);
    if (parsed.protocol !== 'file:' || !filePath) return false;
    const target = path.normalize(fileURLToPath(parsed));
    const expected = path.normalize(path.resolve(filePath));
    return process.platform === 'win32' ? target.toLowerCase() === expected.toLowerCase() : target === expected;
  } catch {
    return false;
  }
}
