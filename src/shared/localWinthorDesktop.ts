/**
 * Instalação do WinThor desktop pelo assistente do ambiente local (spec instalar-winthor-local): o que sai do pacote
 * compartilhado pelo time e o que muda numa pasta que já existe. Lógica pura; quem lê e grava é o serviço.
 */

/** O menu do WinThor tem caminhos fixos para C:\WinThor\Spool: não há outra pasta possível. */
export const WINTHOR_DESKTOP_DIR = 'C:\\Winthor';

export type DesktopFileKind = 'core' | 'routine' | 'ini';
export interface DesktopSourceFile {
  /** Caminho no pacote, como veio */
  source: string;
  /** Destino relativo a C:\Winthor, com barras normais (ex.: Prod/Lib/midas.dll) */
  target: string;
  size: number;
  kind: DesktopFileKind;
}

const ROUTINE_EXT = /\.(pc|exe|dll|dep|ass|val|webdep)$/i;
/** Cópias que as pessoas deixam ao lado do original (PCINF000-backup2.EXE, PCINFTAB-back.PC, PCSIS1.old) */
const LEFTOVER = /\.(old|bak|bkp|tmp)$|-(?:back|backup)\d*\.[^.]+$/i;
/** Partes que viram outro caminho no Windows: `..`, unidade, fluxo alternativo, nomes reservados, ponto ou espaço no fim */
// eslint-disable-next-line no-control-regex
const UNSAFE_PART = /^\.{0,2}$|[<>:"|?*\u0000-\u001f]|[. ]$|^(con|prn|aux|nul|com\d|lpt\d)(\.|$)/i;

/** Lista só o que interessa do pacote. Item com caminho perigoso, sobra, Spool e preferência de usuário ficam de fora. */
export function pickDesktopFiles(entries: { path: string; size: number }[]): DesktopSourceFile[] {
  const files = new Map<string, DesktopSourceFile>();
  const split = entries.map((e) => ({ ...e, parts: e.path.replace(/\\/g, '/').split('/') }));
  // O pacote pode ter ou não a pasta Winthor em volta: quem manda é onde está Prod/PCINF000.EXE
  const menu = split.find(({ parts }) => parts.length <= 4 && /^pcinf000\.exe$/i.test(parts[parts.length - 1]) && /^prod$/i.test(parts[parts.length - 2] ?? ''));
  if (!menu) return [];
  const root = menu.parts.slice(0, -2).join('/').toLowerCase();
  for (const { path, size, parts } of split) {
    const depth = menu.parts.length - 2;
    if (parts.slice(0, depth).join('/').toLowerCase() !== root) continue;
    const rel = parts.slice(depth);
    if (rel.length < 2 || rel.some((p) => UNSAFE_PART.test(p)) || !/^prod$/i.test(rel[0])) continue;
    const name = rel[rel.length - 1];
    if (LEFTOVER.test(name)) continue;
    let kind: DesktopFileKind | undefined;
    if (rel.length === 2) kind = /^winthor\.ini$/i.test(name) ? 'ini' : /^(pcinf000\.exe|pcinftab\.pc)$/i.test(name) ? 'core' : undefined;
    else if (/^lib$/i.test(rel[1])) kind = 'core';
    // O módulo 000 guarda a outra cópia do próprio menu
    else if (/^mod-000$/i.test(rel[1]) && rel.length === 3 && /^pcinf000\.exe$/i.test(name)) kind = 'core';
    else if (/^mod-\d+$/i.test(rel[1]) && rel.length === 3 && ROUTINE_EXT.test(name)) kind = 'routine';
    if (!kind) continue;
    const target = ['Prod', ...rel.slice(1)].join('/');
    // O Windows não diferencia maiúsculas: um segundo item com o mesmo destino é ignorado
    if (!files.has(target.toLowerCase())) files.set(target.toLowerCase(), { source: path, target, size, kind });
  }
  return [...files.values()];
}

export interface DesktopSourceSummary {
  /** Nome do zip ou da pasta escolhida */
  name: string;
  coreFiles: number;
  coreBytes: number;
  libFiles: number;
  routineFiles: number;
  routineBytes: number;
  hasIni: boolean;
}

export function summarizeDesktopFiles(name: string, files: DesktopSourceFile[]): DesktopSourceSummary {
  const of = (kind: DesktopFileKind) => files.filter((f) => f.kind === kind);
  const sum = (list: DesktopSourceFile[]) => list.reduce((total, f) => total + f.size, 0);
  const core = of('core');
  return {
    name,
    coreFiles: core.length,
    coreBytes: sum(core),
    libFiles: core.filter((f) => /^prod\/lib\//i.test(f.target)).length,
    routineFiles: of('routine').length,
    routineBytes: sum(of('routine')),
    hasIni: of('ini').length > 0
  };
}

export type OracleClient32 = 'found' | 'only64' | 'missing';

/** O que já existe nesta máquina. */
export interface LocalDesktopStatus {
  menu: boolean;
  lib: boolean;
  ini: boolean;
  oracleClient: OracleClient32;
  startRunning: boolean;
  /** Quando a pessoa marcou que a infraestrutura ativou (ISO); o Hub não tem como conferir */
  activatedAt?: string;
}

export interface LocalDesktopInspect {
  success: boolean;
  error?: string;
  status?: LocalDesktopStatus;
  source?: DesktopSourceSummary;
  /** Arquivo Winthor.ini escolhido à parte (só o caminho; o conteúdo nunca vai para a tela) */
  iniFile?: string;
  freeBytes?: number;
  machine?: string;
}

export interface LocalDesktopPlan {
  success: boolean;
  error?: string;
  add: number;
  /** Trocados, com cópia .bak do atual */
  replace: string[];
  same: number;
  bytes: number;
}

export interface LocalDesktopProgress {
  done: number;
  total: number;
  file: string;
  percent: number;
}

export interface LocalDesktopInstallResult {
  success: boolean;
  cancelled?: boolean;
  error?: string;
  added?: number;
  replaced?: number;
  /** A pasta das rotinas estava vazia nas Configurações e foi preenchida */
  appPathSet?: boolean;
}

export const desktopInstalled = (s: LocalDesktopStatus) => s.menu && s.lib && s.ini;

/** O que ainda falta depois dos arquivos, na ordem em que se resolve. */
export function desktopPending(s: LocalDesktopStatus): string[] {
  const pending: string[] = [];
  if (!s.menu) pending.push('o menu (PCINF000.EXE)');
  if (!s.lib) pending.push('as bibliotecas (Prod\\Lib)');
  if (!s.ini) pending.push('o Winthor.ini');
  if (s.oracleClient !== 'found') pending.push('o Oracle Client de 32 bits');
  if (!s.startRunning) pending.push('o WinThor Start');
  if (!s.activatedAt) pending.push('a ativação pela infraestrutura');
  return pending;
}

/** Texto para a pessoa colar no chamado; o Hub não abre o chamado. */
export function activationTicketText(s: LocalDesktopStatus, machine?: string): string {
  return [
    'Solicito a ativação do WinThor nesta máquina.',
    '',
    `Computador: ${machine || 'não identificado'}`,
    `Pasta: ${WINTHOR_DESKTOP_DIR} (${desktopInstalled(s) ? 'menu, bibliotecas e Winthor.ini já copiados' : 'cópia incompleta'})`,
    `Oracle Client de 32 bits: ${s.oracleClient === 'found' ? 'instalado' : 'não encontrado'}`,
    `WinThor Start: ${s.startRunning ? 'em execução' : 'não encontrado'}`
  ].join('\n');
}
