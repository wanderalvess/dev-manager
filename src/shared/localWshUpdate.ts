/**
 * Atualização do WSH instalado no Windows (decisão 0006): o Hub troca o `winthor-integracao-core.jar` da instalação
 * local pelo de uma versão nova, com o serviço parado e backup ao lado, o mesmo que a opção 3 do instalador faz.
 * Aqui ficam os formatos e a lógica pura; quem mexe em disco e serviço é o `LocalWshUpdateService` (main).
 */

import type { ServiceState } from './types';
import type { WshRequiredFeature, WshUpdateVerdict } from './wshUpdate';

export const LOCAL_WSH_JAR = 'winthor-integracao-core.jar';

export interface LocalWshInspectResult {
  success: boolean;
  error?: string;
  /** Pasta da instalação; ausente quando o WSH não está instalado */
  root?: string;
  jarPath?: string;
  version?: string;
  serviceState?: ServiceState;
  /** Backups ao lado do jar, do mais novo para o mais antigo (nomes de arquivo) */
  backups?: string[];
}

export interface LocalWshPrepareRequest {
  version?: string;
  /** Instalador (.exe) ou jar já baixado, no lugar do download */
  localFile?: string;
}

export interface LocalWshPrepareResult {
  success: boolean;
  error?: string;
  version?: string;
  verdict?: WshUpdateVerdict;
  sizeBytes?: number;
  /** O que o jar novo exige do WTA (a conferência contra o WTA local ainda é manual, pela rotina 801) */
  requires?: WshRequiredFeature[];
}

export interface LocalWshApplyResult {
  success: boolean;
  error?: string;
  /** O serviço voltou a ficar em execução depois da troca */
  started?: boolean;
  backup?: string;
  logTail?: string;
}

export interface LocalWshInstallerResult {
  success: boolean;
  error?: string;
  /** Onde o instalador ficou no disco */
  file?: string;
  /** O Windows abriu o instalador */
  opened?: boolean;
}

const BACKUP_RE = /^winthor-integracao-core\.jar\.bak-[0-9A-Za-z._]+$/;

/** Nome de backup aceito para restaurar: só o padrão que o Hub grava, sem caminho. */
export function isLocalWshBackupName(name: unknown): name is string {
  return typeof name === 'string' && BACKUP_RE.test(name);
}

/** Dos arquivos da pasta, os backups do jar, do mais novo para o mais antigo. */
export function localWshBackups(files: { name: string; mtimeMs: number }[]): string[] {
  return files
    .filter((f) => isLocalWshBackupName(f.name))
    .sort((a, b) => b.mtimeMs - a.mtimeMs)
    .map((f) => f.name);
}

/** As últimas linhas de um log, para mostrar quando o serviço não sobe. */
export function tailLines(text: string, count = 30): string {
  const lines = text.split(/\r?\n/);
  while (lines.length && !lines[lines.length - 1].trim()) lines.pop();
  return lines.slice(-count).join('\n');
}

/** Valores que o instalador do WSH pede na instalação completa (opção 1), para a pessoa preencher. */
export const LOCAL_WSH_INSTALL_STEPS = [
  'O Hub baixa o instalador da versão escolhida e abre para você.',
  'No passo 3 do instalador, escolha a opção 1 "Realizar instalação completa".',
  'Informe a conexão do banco quando ele pedir (o mesmo banco do WTA; SID usa ":" e SERVICE_NAME usa "/" na URL).',
  'Ao terminar, o serviço winthor-integracao-core aparece no cartão WinThor Hub. Clique em Conferir de novo.'
];
