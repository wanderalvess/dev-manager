import type { JiraVersionMention } from './azureRoutineTypes';
import { fillRoutines, latestPerBranch, sortMentionsNewestFirst, type BranchCycles } from './jiraIssueVersions';

/** Título no padrão do time: "2030 - Adequação…" ou "2030/2075 - Ajuste…". */
const TITLE_ROUTINES = /^\s*(?:\[[^\]]*\]\s*)?(\d{3,4}(?:\s*(?:[/,&+]|\be\b)\s*\d{3,4})*)\s*[-–—:]/;

/** Rotinas que abrem o título da issue; vazio quando ele não segue o padrão. */
export function routinesFromTitle(title: string | undefined): string[] {
  const match = TITLE_ROUTINES.exec(title || '');
  return match ? (match[1].match(/\d+/g) ?? []).map((n) => String(Number(n))) : [];
}

export interface ScopedVersions {
  /** Entregas da própria issue e das subtarefas: o que há para testar. */
  versions: JiraVersionMention[];
  /** Citadas em outro contexto: issue vinculada, outra rotina ou só no texto (ex.: a versão em que o cliente viu o erro). */
  others: JiraVersionMention[];
}

/**
 * Separa as versões da issue das que só aparecem por perto. As vinculadas nunca disputam com as da issue: uma build mais
 * recente de outra issue não pode tomar o lugar da que se vai testar.
 */
export function scopeVersions(mentions: JiraVersionMention[], linkedKeys: ReadonlySet<string>, title: string | undefined, cycles: BranchCycles): ScopedVersions {
  const isLinked = (m: JiraVersionMention) => linkedKeys.has(m.issueKey);
  const filled = fillRoutines([...fillRoutines(mentions.filter((m) => !isLinked(m))), ...mentions.filter(isLinked)]);
  let main = filled.filter((m) => !isLinked(m));

  // Só vale se alguma versão for mesmo da rotina do título ("2026 - Planejamento" não é rotina)
  const titled = new Set(routinesFromTitle(title));
  const ofTitle = main.filter((m) => m.routine && titled.has(m.routine));
  if (ofTitle.length > 0) main = ofTitle;

  // A entrega é avisada em comentário; com uma entrega da rotina, a versão do título ou da descrição é só contexto
  const delivered = new Set(main.filter((m) => m.source === 'comment').map((m) => m.routine ?? ''));
  main = main.filter((m) => m.source === 'comment' || !delivered.has(m.routine ?? ''));

  const versions = sortMentionsNewestFirst(latestPerBranch(main, cycles));
  const shown = new Set(versions.map((m) => `${m.version}|${m.routine ?? ''}`));
  const rest = filled.filter((m) => !main.includes(m) && !shown.has(`${m.version}|${m.routine ?? ''}`));
  return { versions, others: sortMentionsNewestFirst(latestPerBranch(rest, cycles)) };
}
