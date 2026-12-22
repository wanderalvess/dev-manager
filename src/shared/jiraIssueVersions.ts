import type { JiraVersionMention } from './azureRoutineTypes';

const ISSUE_KEY = /^[A-Z][A-Z0-9_]*-\d{1,9}$/;

/** Aceita ABC-123 (qualquer caixa) ou o link da issue (…/browse/ABC-123). */
export function parseJiraIssueKey(input: string): string | null {
  const text = (input || '').trim();
  const fromUrl = /\/browse\/([A-Za-z][A-Za-z0-9_]*-\d{1,9})(?:[/?#]|$)/.exec(text) ?? /[?&]selectedIssue=([A-Za-z][A-Za-z0-9_]*-\d{1,9})/.exec(text);
  const key = (fromUrl ? fromUrl[1] : text).toUpperCase();
  return ISSUE_KEY.test(key) ? key : null;
}

/** Chave segura para entrar numa JQL (só letras, números, sublinhado e hífen). */
export function isSafeIssueKey(key: string): boolean {
  return ISSUE_KEY.test(key);
}

// Quatro números separados por ponto, sem estar colados a outros dígitos ou pontos (evita pedaço de IP e de data)
const VERSION = /(?<![\d.])(#)?(\d{1,3}\.\d{1,3}\.\d{1,3}\.\d{1,5})(?!\.?\d)/g;
const ROUTINE_PATTERNS = [/PCSIS\s*(\d{2,4})/gi, /\brotina\s*(?:n[º°o.]*\s*)?(\d{2,4})\b/gi];

/** 38.00.00.140 e 38.0.0.140 são a mesma versão: tira os zeros à esquerda de cada parte. */
export function normalizeVersion(version: string): string {
  return version.split('.').map((part) => String(Number(part))).join('.');
}

function routinesIn(text: string): string[] {
  const found = new Set<string>();
  for (const pattern of ROUTINE_PATTERNS) {
    for (const match of text.matchAll(pattern)) found.add(String(Number(match[1])));
  }
  return Array.from(found);
}

/**
 * Versões citadas num texto. Com `#` na frente vale qualquer número; sem ele, só ciclo de 20 a 99 no primeiro número
 * (38.0.0.172), para não confundir com IP ou versão de biblioteca. A rotina vai junto quando a linha (ou, na falta,
 * o texto inteiro) cita uma só; sem nenhuma citação no texto vale `fallbackRoutine` (a rotina única da issue).
 */
export function extractVersions(text: string, fallbackRoutine?: string): { version: string; routine?: string }[] {
  const wholeRoutines = routinesIn(text);
  const result: { version: string; routine?: string }[] = [];
  for (const line of (text || '').split(/\r?\n/)) {
    const lineRoutines = routinesIn(line);
    for (const match of line.matchAll(VERSION)) {
      const major = Number(match[2].split('.')[0]);
      if (!match[1] && (major < 20 || major > 99)) continue;
      const routines = lineRoutines.length > 0 ? lineRoutines : wholeRoutines;
      const routine = routines.length === 0 ? fallbackRoutine : routines.length === 1 ? routines[0] : undefined;
      result.push({ version: normalizeVersion(match[2]), routine });
    }
  }
  return result;
}

export interface IssueTextPart {
  source: JiraVersionMention['source'];
  text: string;
  author?: string;
  created?: string;
}

/** Versões de todos os textos de uma issue, sem repetir a mesma versão/rotina/issue (fica a citação mais recente). */
export function mentionsFromIssue(issueKey: string, parts: IssueTextPart[]): JiraVersionMention[] {
  const byId = new Map<string, JiraVersionMention>();
  // O título costuma dizer a rotina ("Ajuste na rotina 132") e o comentário só a versão
  const issueRoutines = routinesIn(parts.map((p) => p.text).join('\n'));
  const fallbackRoutine = issueRoutines.length === 1 ? issueRoutines[0] : undefined;
  for (const part of parts) {
    for (const hit of extractVersions(part.text, fallbackRoutine)) {
      const id = `${issueKey}|${hit.version}|${hit.routine ?? ''}`;
      const mention: JiraVersionMention = { ...hit, issueKey, source: part.source, author: part.author, created: part.created };
      const previous = byId.get(id);
      if (!previous || (mention.created ?? '') > (previous.created ?? '')) byId.set(id, mention);
    }
  }
  return Array.from(byId.values());
}

/** Mais recente primeiro; citação sem data (título, descrição) vai para o fim. */
export function sortMentionsNewestFirst(mentions: JiraVersionMention[]): JiraVersionMention[] {
  return [...mentions].sort((a, b) => {
    const ta = a.created ? Date.parse(a.created) : 0;
    const tb = b.created ? Date.parse(b.created) : 0;
    return tb - ta;
  });
}

function buildNumber(version: string): number {
  return Number(version.split('.')[3] ?? 0);
}

/** Citação a manter entre duas da mesma linha: a de comentário mais recente; sem data, a de build maior. */
function isNewer(a: JiraVersionMention, b: JiraVersionMention): boolean {
  const ta = a.created ? Date.parse(a.created) : 0;
  const tb = b.created ? Date.parse(b.created) : 0;
  if (ta !== tb) return ta > tb;
  return buildNumber(a.version) > buildNumber(b.version);
}

/**
 * Dá rotina à citação que não diz qual (a subtarefa costuma trazer só a versão): a única rotina de toda a busca ou,
 * havendo várias, a única que cita a mesma versão. Sem isso a versão aparece duas vezes, com e sem a rotina.
 */
export function fillRoutines(mentions: JiraVersionMention[]): JiraVersionMention[] {
  const all = new Set(mentions.map((m) => m.routine).filter(Boolean));
  return mentions.map((m) => {
    if (m.routine) return m;
    const candidates = all.size === 1 ? all : new Set(mentions.filter((o) => o.version === m.version && o.routine).map((o) => o.routine));
    return candidates.size === 1 ? { ...m, routine: Array.from(candidates)[0] } : m;
  });
}

/**
 * Uma versão por rotina e por ciclo (primeiro número: 38, 40…, que na prática é Suporte, Master ou Develop). Quando uma
 * versão é regerada por defeito, vale a citada no comentário mais recente; a mesma versão em várias issues vira uma só.
 */
export function latestPerLine(mentions: JiraVersionMention[]): JiraVersionMention[] {
  const byLine = new Map<string, JiraVersionMention>();
  for (const mention of fillRoutines(mentions)) {
    const line = `${mention.routine ?? ''}|${mention.version.split('.')[0]}`;
    const previous = byLine.get(line);
    if (!previous || isNewer(mention, previous)) byLine.set(line, mention);
  }
  return Array.from(byLine.values());
}

export type VersionBranch = NonNullable<JiraVersionMention['branch']>;

/** Ciclo (primeiro número) de cada branch: o que está em Configurações; vazio = sem mapa para ela. */
export type BranchCycles = Partial<Record<VersionBranch, number>>;

function cycleIn(text?: string): number | undefined {
  const match = /(\d{2,3})/.exec(text || '');
  return match ? Number(match[1]) : undefined;
}

/** Monta o mapa ciclo → branch: suporte e release saem do nome da branch (support/38.0), master e develop são digitados. */
export function buildBranchCycles(config: {
  supportBranch?: string;
  releaseBranch?: string;
  masterCycle?: string;
  developCycle?: string;
  releaseActive: boolean;
}): BranchCycles {
  const cycles: BranchCycles = {};
  const master = cycleIn(config.masterCycle);
  const develop = cycleIn(config.developCycle);
  const support = cycleIn(config.supportBranch);
  const release = config.releaseActive ? cycleIn(config.releaseBranch) : undefined;
  if (master !== undefined) cycles.master = master;
  if (develop !== undefined) cycles.develop = develop;
  if (support !== undefined) cycles.support = support;
  if (release !== undefined) cycles.release = release;
  return cycles;
}

/**
 * Com o mapa configurado: só as branches mapeadas entram (as demais são ciclos antigos), cada uma com a última build,
 * marcadas com a branch. Sem mapa nenhum, cai em `latestPerLine`.
 */
export function latestPerBranch(mentions: JiraVersionMention[], cycles: BranchCycles): JiraVersionMention[] {
  const entries = Object.entries(cycles) as [VersionBranch, number][];
  if (entries.length === 0) return latestPerLine(mentions);
  const filled = fillRoutines(mentions);
  const out: JiraVersionMention[] = [];
  for (const [branch, cycle] of entries) {
    const ofBranch = filled.filter((m) => Number(m.version.split('.')[0]) === cycle).map((m) => ({ ...m, branch }));
    out.push(...latestPerLine(ofBranch));
  }
  return out;
}
