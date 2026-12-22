// Tipos do download de rotinas direto do Azure DevOps (pipelines PCSIS<código>), alternativa à CCW.

/** Rotina do WinThor (C:\Winthor\Prod) ou do PDV/WinVarejo (rotina 2030). */
export type AzureRoutineKind = 'winthor' | 'pdv';

/** Build concluída de um pipeline PCSIS<código>; o número da build é a versão liberada. */
export interface AzureRoutineBuild {
  buildId: number;
  /** Versão liberada (número da build no Azure). */
  version: string;
  finishTime?: string;
  requestedFor?: string;
  sourceBranch?: string;
  webUrl?: string;
}

/** Estágio de uma release (nos pipelines das rotinas, os canais da CCW: Suporte, Corrente, Produção). */
export interface AzureReleaseStage {
  name: string;
  /** Status do Azure: succeeded, partiallySucceeded, inProgress, notStarted, rejected, canceled... */
  status: string;
}

/** Release como o Azure devolve, já reduzida ao que o Hub usa. */
export interface AzureReleaseInfo {
  id: number;
  name: string;
  createdOn?: string;
  createdBy?: string;
  stages: AzureReleaseStage[];
  artifacts: { type: string; version?: string; buildId?: number; branch?: string }[];
}

/** Release liberada (ao menos um estágio concluído com sucesso) de uma rotina. */
export interface AzureRoutineRelease {
  releaseId: number;
  /** Nome da release (ex.: Release-154). */
  name: string;
  /** Versão liberada: o número da build que a release publicou. */
  version: string;
  /** Build de origem da release; permite baixar sem depender do nome do pipeline de build. */
  buildId?: number;
  branch?: string;
  createdOn?: string;
  createdBy?: string;
  stages: AzureReleaseStage[];
}

export interface AzureRoutineBuildsResult {
  success: boolean;
  routineCode?: string;
  /** Nome do pipeline (PCSIS<código>). */
  pipelineName?: string;
  kind?: AzureRoutineKind;
  /** Pasta onde a rotina será gravada. */
  destinationDir?: string;
  /** Como a rotina é entregue: um .PC avulso ou um pacote .zip extraído na pasta. */
  deliveredAs?: 'file' | 'package';
  builds: AzureRoutineBuild[];
  /** Releases liberadas da rotina (definição de release de mesmo nome), da mais recente para a mais antiga. */
  releases?: AzureRoutineRelease[];
  /** Nome da definição de release encontrada. */
  releaseDefinitionName?: string;
  /** Por que as releases não vieram (sem definição, PAT sem Release: Read...). */
  releasesMessage?: string;
  /** Por que as builds do pipeline não vieram (as releases responderam). */
  buildsMessage?: string;
  error?: string;
  message?: string;
}

export interface AzureRoutineInstallRequest {
  /** Código (132, 2030) ou nome (PCSIS132) da rotina. */
  routineCodeOrName: string;
  /** Versão liberada, exatamente como no número da build (ex.: a informada na issue). */
  version: string;
  /** Faz cópia .bak do que for substituído (padrão: sim). */
  backupExisting?: boolean;
  /** Build de origem (vem da release escolhida); dispensa localizar o pipeline de build pelo nome. */
  buildId?: number;
}

/** Issue do Jira, reduzida ao que a busca pela issue pai mostra. */
export interface JiraIssueRef {
  key: string;
  type: string;
  summary: string;
  status: string;
  url: string;
  /** Como ela se liga à issue buscada: subtarefa (codificação, bug) ou issue vinculada. */
  relation?: 'subtask' | 'link';
}

/** Versão citada no texto de uma issue (descrição, título ou comentário), por exemplo "#38.0.0.172". */
export interface JiraVersionMention {
  /** Sem o "#". */
  version: string;
  /** Código da rotina citado junto (PCSIS132 ou "rotina 132"), quando há um só. */
  routine?: string;
  issueKey: string;
  source: 'summary' | 'description' | 'comment';
  author?: string;
  created?: string;
  /** Branch a que o ciclo da versão pertence, conforme Configurações (master, develop, suporte, release). */
  branch?: 'master' | 'develop' | 'support' | 'release';
}

export interface JiraIssueVersionsResult {
  success: boolean;
  /** Existe uma fonte Jira ativa com token (Configurações › Integrações & Tokens). */
  configured: boolean;
  issue?: JiraIssueRef;
  /** Subtarefas e issues vinculadas lidas junto com a issue. */
  related: JiraIssueRef[];
  /** Versões citadas, da mais recente para a mais antiga. */
  versions: JiraVersionMention[];
  /** Citadas fora do escopo da issue: em vinculadas, de outra rotina ou só na descrição. */
  otherVersions?: JiraVersionMention[];
  error?: string;
  message?: string;
}
