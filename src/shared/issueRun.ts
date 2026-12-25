// Fluxo guiado "Testar pela issue": contratos compartilhados entre main, preload e renderer.
// Um fluxo (IssueRun) guarda a issue, a versão, os casos do Zephyr e o que já foi enviado. Cada caso executado
// é uma evidência (EvidenceSession) normal; o fluxo só aponta para ela pelo `sessionId`.
import type { EvidenceSummary } from './evidenceTypes';

export const ISSUE_RUN_STAGES = ['issue', 'version', 'cases', 'run', 'send'] as const;
export type IssueRunStage = (typeof ISSUE_RUN_STAGES)[number];

/** Rótulos das etapas, como aparecem na trilha da tela. */
export const ISSUE_RUN_STAGE_LABEL: Record<IssueRunStage, string> = {
  issue: 'Issue',
  version: 'Versão',
  cases: 'Casos',
  run: 'Execução',
  send: 'Envio'
};

export type IssueRunBranch = 'master' | 'develop' | 'support' | 'release';

/** Versão a testar: a escolhida na etapa Versão (ou a que o QA disse já estar instalada). */
export interface IssueRunVersion {
  /** Ex.: "38.0.0.172". */
  version: string;
  /** Rotina citada na issue (ex.: "316"), quando houver. */
  routine?: string;
  branch?: IssueRunBranch;
  /** De onde veio: chave da issue ou subtarefa que citou a versão. */
  source?: string;
  /** Quando o Hub terminou de instalar; ausente se o QA pulou a instalação. */
  installedAt?: string;
  /** O QA marcou "já está instalada": o Hub não baixou nada. */
  skipped?: boolean;
}

export interface IssueRunCase {
  /** PROJETO-T123. */
  key: string;
  name: string;
  /** Marcado para executar na etapa Casos. */
  selected: boolean;
  /** O caso está no ciclo escolhido: `false` = o Zephyr recusaria o resultado; ausente = ainda não se sabe (sem ciclo). */
  inCycle?: boolean;
  /** Último erro ao criar a evidência do caso (o fluxo segue com os outros). */
  error?: string;
  /** Caso informado à mão (sem vínculo com a issue no Zephyr). */
  manual?: boolean;
  /** Evidência criada para o caso ao iniciar a execução. */
  sessionId?: string;
  /** Contagem dos passos da evidência, atualizada por `issueRunRefresh`. */
  summary?: EvidenceSummary;
  /** Quantos passos têm print. */
  prints?: number;
}

export type IssueRunDestinationStatus = 'idle' | 'sent' | 'partial' | 'failed';

/** O que aconteceu com um caso ao enviar para o Zephyr. */
export interface IssueRunCaseSend {
  caseKey: string;
  status: 'sent' | 'failed';
  /** Status gravado no Zephyr (Pass, Fail, Blocked). */
  resultStatus?: string;
  resultId?: number;
  attached: number;
  attachFailed: number;
  /** Nomes dos prints que não subiram, para o reenvio anexar só eles no mesmo resultado. */
  failedPrints?: string[];
  error?: string;
}

/**
 * O resultado foi gravado, mas faltou print, e dá para anexá-lo sem criar outro resultado. Exige o id do resultado e
 * saber quais faltaram (envio antigo, sem `failedPrints`, só quando nenhum subiu: senão o reenvio duplicaria anexos).
 */
export const canRetryPrints = (c: IssueRunCaseSend): boolean =>
  c.status === 'sent' && c.resultId !== undefined && c.attachFailed > 0 && (c.failedPrints !== undefined || c.attached === 0);

/** Falta algo no Zephyr que o reenvio resolve. */
export const zephyrNeedsResend = (z: Pick<IssueRunZephyrSend, 'status' | 'cases'>): boolean =>
  z.status === 'failed' || z.status === 'partial' || z.cases.some(canRetryPrints);

export interface IssueRunZephyrSend {
  status: IssueRunDestinationStatus;
  at?: string;
  error?: string;
  cases: IssueRunCaseSend[];
}

export interface IssueRunJiraSend {
  status: IssueRunDestinationStatus;
  at?: string;
  error?: string;
  /** Etapa que falhou: com 'report' ou 'attach' o comentário pode ter sido gravado; ver `commentPosted`. */
  failedStep?: 'report' | 'attach' | 'comment';
  attached: string[];
  /** O comentário já está na issue: reenviar só o que falta não pode repeti-lo. */
  commentPosted?: boolean;
  /** Texto que foi de fato publicado: com anexo que falhou, difere da prévia. */
  comment?: string;
}

export interface IssueRun {
  /** `PROJ-1234__AAAAMMDD-HHMMSS`; também o nome do arquivo. */
  id: string;
  issueKey: string;
  issueSummary?: string;
  issueType?: string;
  issueStatus?: string;
  issueAssignee?: string;
  /** Endereço da issue no Jira; vazio em fluxos criados antes do botão "Abrir no Jira". */
  issueUrl?: string;
  /** Descrição da issue (texto simples), guardada ao criar o fluxo; ausente em fluxos antigos. */
  issueDescription?: string;
  issueSubtasks?: { key: string; summary: string; status?: string; url?: string }[];
  stage: IssueRunStage;
  tester?: string;
  version?: IssueRunVersion;
  /** Ciclo do Zephyr (PROJ-C45) que recebe os resultados. */
  cycleKey?: string;
  /** Nome do ciclo, lido do Zephyr ao escolher a chave. */
  cycleName?: string;
  /** Por que o ciclo não pôde ser lido (não existe, sem permissão): a chave fica guardada, mas `inCycle` fica indefinido. */
  cycleError?: string;
  cases: IssueRunCase[];
  zephyr: IssueRunZephyrSend;
  jira: IssueRunJiraSend;
  createdAt: string;
  updatedAt: string;
}

export interface IssueRunListItem {
  id: string;
  issueKey: string;
  issueSummary?: string;
  stage: IssueRunStage;
  casesCount: number;
  selectedCount: number;
  updatedAt: string;
  zephyr: IssueRunDestinationStatus;
  jira: IssueRunDestinationStatus;
}

export interface IssueRunCreateInput {
  /** Chave da issue do Jira ou o link dela. */
  issue: string;
  tester?: string;
}

/** Campos que a tela pode mudar direto; `version: null` apaga a versão escolhida. */
export interface IssueRunPatch {
  stage?: IssueRunStage;
  tester?: string;
  cycleKey?: string;
  version?: IssueRunVersion | null;
}

export interface IssueRunSendInput {
  /** O QA leu o resumo e autorizou: sem isso nada é enviado. */
  confirmed: boolean;
  zephyr: boolean;
  jira: boolean;
  /** Anexar também os vídeos (até o limite do Jira). Padrão: não. */
  includeVideos?: boolean;
}

export interface IssueRunSendPreviewCase {
  caseKey: string;
  name: string;
  sessionId: string;
  summary: EvidenceSummary;
  prints: number;
  /** Por que este caso não pode ser enviado (passo pendente, sem passos…). */
  problems: string[];
}

/** O que o envio vai fazer, calculado sem enviar nada. */
export interface IssueRunSendPreview {
  cases: IssueRunSendPreviewCase[];
  /** Comentário exato que vai para a issue do Jira. */
  jiraComment: string;
  /** Nomes dos arquivos que vão anexados à issue. */
  jiraAttachments: string[];
  /** Problemas do fluxo todo (sem ciclo, nenhum caso executado). */
  problems: string[];
  canSend: boolean;
}

export const ISSUE_RUN_ID_RE = /^[A-Z][A-Z0-9_]{1,20}-\d{1,9}__\d{8}-\d{6}$/;
export const isValidIssueRunId = (id: unknown): id is string => typeof id === 'string' && ISSUE_RUN_ID_RE.test(id);

/** Etapa seguinte; a última devolve ela mesma. */
export function nextIssueRunStage(stage: IssueRunStage): IssueRunStage {
  return ISSUE_RUN_STAGES[Math.min(ISSUE_RUN_STAGES.indexOf(stage) + 1, ISSUE_RUN_STAGES.length - 1)];
}

/** Etapa anterior; a primeira devolve ela mesma. */
export function previousIssueRunStage(stage: IssueRunStage): IssueRunStage {
  return ISSUE_RUN_STAGES[Math.max(ISSUE_RUN_STAGES.indexOf(stage) - 1, 0)];
}
