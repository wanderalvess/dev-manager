import type { AzureInstallPhase } from '../../../shared/azureInstallProgress';
// Funções puras da etapa Versão do fluxo "Testar pela issue".
import type { JiraVersionMention, RoutineItem } from '../../../shared/types';
import type { IssueRunBranch, IssueRunVersion } from '../../../shared/issueRun';
import { normalizeVersion } from '../../../shared/jiraIssueVersions';

export const BRANCH_LABEL: Record<IssueRunBranch, string> = {
  master: 'Master',
  support: 'Suporte',
  develop: 'Desenvolvimento',
  release: 'Release'
};

export const SOURCE_LABEL: Record<JiraVersionMention['source'], string> = {
  summary: 'título',
  description: 'descrição',
  comment: 'comentário'
};

export type BranchFilter = 'all' | IssueRunBranch;

const VERSION_FORMAT = /^\d{1,3}\.\d{1,3}\.\d{1,3}\.\d{1,5}$/;

/** Formato 38.0.0.172 (quatro números). Devolve a versão normalizada ou null. */
export function parseVersionInput(input: string): string | null {
  const text = (input || '').trim().replace(/^#/, '');
  return VERSION_FORMAT.test(text) ? normalizeVersion(text) : null;
}

/** Código da rotina digitado: 316, PCSIS316 ou "rotina 316" viram "316". */
export function parseRoutineInput(input: string): string | null {
  const match = /^(?:PCSIS|rotina)?\s*(\d{2,4})$/i.exec((input || '').trim());
  return match ? String(Number(match[1])) : null;
}

/** Filtros que valem para a lista: "Todas" e uma por branch presente (só aparecem se houver mais de uma). */
export function availableFilters(mentions: JiraVersionMention[]): BranchFilter[] {
  const order = Object.keys(BRANCH_LABEL) as IssueRunBranch[];
  const present = order.filter((b) => mentions.some((m) => m.branch === b));
  return present.length > 0 ? ['all', ...present] : [];
}

export function filterMentions(mentions: JiraVersionMention[], filter: BranchFilter): JiraVersionMention[] {
  return filter === 'all' ? mentions : mentions.filter((m) => m.branch === filter);
}

export const filterLabel = (filter: BranchFilter): string => (filter === 'all' ? 'Todas' : `Só ${BRANCH_LABEL[filter]}`);

export interface RoutineGroup {
  /** Ausente quando a issue não diz a rotina. */
  routine?: string;
  mentions: JiraVersionMention[];
}

/** Agrupa por rotina na ordem em que aparecem (a mais recente primeiro); sem rotina citada vai para o fim. */
export function groupByRoutine(mentions: JiraVersionMention[]): RoutineGroup[] {
  const groups = new Map<string, RoutineGroup>();
  for (const m of mentions) {
    const key = m.routine ?? '';
    const group = groups.get(key);
    if (group) group.mentions.push(m);
    else groups.set(key, { routine: m.routine, mentions: [m] });
  }
  return Array.from(groups.values()).sort((a, b) => Number(!a.routine) - Number(!b.routine));
}

/** O serviço só marca a branch quando há ciclos configurados; sem nenhuma marca, a lista é por ciclo. */
export const hasBranches = (mentions: JiraVersionMention[]): boolean => mentions.some((m) => m.branch);

export const mentionKey = (m: JiraVersionMention): string => `${m.issueKey}|${m.version}|${m.routine ?? ''}`;

/** A citação da versão gravada no fluxo; a mesma versão pode existir em duas rotinas. */
export function findSavedMention(mentions: JiraVersionMention[], saved: IssueRunVersion | undefined): JiraVersionMention | undefined {
  const same = mentions.filter((m) => m.version === saved?.version);
  return same.find((m) => m.routine === saved?.routine) ?? same.find((m) => !m.routine || !saved?.routine);
}

/** Há uma versão gravada e a escolhida agora é outra: seguir usaria a antiga sem avisar. */
export function differsFromSaved(saved: IssueRunVersion | undefined, target: string | null, routine: string | undefined): boolean {
  if (!saved || !target) return false;
  return saved.version !== target || Boolean(saved.routine && routine && saved.routine !== routine);
}

/** Versão que o fluxo guarda ao escolher uma citação. `routine` é a da citação ou a que o QA informou. */
export function toRunVersion(m: JiraVersionMention, routine: string | undefined, installedAt?: string, skipped?: boolean): IssueRunVersion {
  const version: IssueRunVersion = { version: m.version, source: m.issueKey };
  if (routine) version.routine = routine;
  if (m.branch) version.branch = m.branch;
  if (installedAt) version.installedAt = installedAt;
  if (skipped) version.skipped = true;
  return version;
}

/** Rotina instalada na máquina pelo código: o arquivo é PCSIS316.EXE, 316.EXE etc. */
export function findInstalledRoutine(routines: RoutineItem[], code: string): RoutineItem | undefined {
  const wanted = String(Number(code));
  return routines.find((r) => {
    const stem = r.name.replace(/\.[^.]+$/, '');
    const match = /^(?:PCSIS)?0*(\d{2,4})$/i.exec(stem);
    return match !== null && String(Number(match[1])) === wanted;
  });
}

export type InstalledState = 'same' | 'outdated' | 'newer' | 'unknown';

function versionParts(v: string): number[] | null {
  const text = v.trim();
  return VERSION_FORMAT.test(text) ? text.split('.').map(Number) : null;
}

/** Compara a versão instalada com a escolhida; sem as duas num formato conhecido, "unknown". */
export function compareInstalled(installed: string | undefined, target: string | undefined): InstalledState {
  const a = versionParts(installed ?? '');
  const b = versionParts(target ?? '');
  if (!a || !b) return 'unknown';
  for (let i = 0; i < 4; i++) {
    if (a[i] !== b[i]) return a[i] < b[i] ? 'outdated' : 'newer';
  }
  return 'same';
}

export const INSTALLED_STATE_LABEL: Record<InstalledState, string> = {
  same: 'é a versão escolhida',
  outdated: 'desatualizada',
  newer: 'mais nova que a escolhida',
  unknown: 'não comparável'
};

export type InstallPhase = 'idle' | 'running' | 'done' | 'error';
export type StageStatus = 'pending' | 'active' | 'done' | 'skipped';

export interface InstallStage {
  id: 'backup' | 'download' | 'install';
  label: string;
  detail: string;
  status: StageStatus;
}

/**
 * Etapas da instalação, na ordem em que acontecem. `at` é a fase avisada pelo Hub durante o download: o backup só é
 * feito junto da instalação. Sem aviso ainda, conta como download.
 */
export function installStages(phase: InstallPhase, backupRequested: boolean, backupPath?: string, at?: AzureInstallPhase): InstallStage[] {
  const running = phase === 'running';
  const done = phase === 'done';
  const writing = at === 'installing';
  const pick = (whileRunning: StageStatus, finished: StageStatus): StageStatus => (running ? whileRunning : done ? finished : 'pending');
  const backupDone: StageStatus = backupRequested && backupPath ? 'done' : 'skipped';
  const atWrite: StageStatus = writing ? 'active' : 'pending';
  return [
    { id: 'download', label: 'Download pelo Azure', detail: 'busca a build da versão escolhida', status: pick(writing ? 'done' : 'active', 'done') },
    {
      id: 'backup',
      label: 'Backup da versão atual',
      detail: !backupRequested ? 'desligado' : done && !backupPath ? 'não havia rotina instalada' : 'guardada para restaurar',
      status: pick(atWrite, backupDone)
    },
    { id: 'install', label: 'Instalação', detail: 'substitui o executável da rotina', status: pick(atWrite, 'done') }
  ];
}
