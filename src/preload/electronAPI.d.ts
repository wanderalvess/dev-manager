import type {
  InfrEnvSaveRequest,
  InfrEnvTemplate,
  InfrManifestSaveRequest,
  InfrManifestSaveResult,
  InfrVersionPreview,
  InfrVersionPreviewRequest
} from '../shared/infrVersionManifest';
import type { Routine801InstalledResult, Routine801PlanRequest, Routine801PlanResult, Routine801VerifyRequest, Routine801VerifyResult } from '../shared/routine801Plan';
import type { DbCompareRequest, DbCompareResult } from '../shared/databaseCompareTypes';
import type { DbImportBatch, DbImportBatchResult } from '../shared/databaseImportTypes';
import type { DbLocksResult } from '../shared/databaseLockTypes';
import type { DbCodeSearchRequest, DbCodeSearchResult, DbInvalidObjectsResult, DbObjectRef, DbRecompileResult } from '../shared/databaseCodeTypes';
import type { InfrCheckCommandId, InfrEnvCheck, InfrRole } from '../shared/infrEnvCheck';
import type { InfrDiagnosticRequest, InfrDiagnosticResult } from '../shared/infrDiagnosticTypes';
import type { WeatherReport } from '../shared/weather';
import type { JiraTodayReport } from '../shared/jiraToday';
import type { InfrOriginCheck } from '../shared/infrOriginCheck';
import type { InfrFirstStepsActionRequest, InfrFirstStepsResult } from '../shared/infrFirstSteps';
import type { InfrActiveEnvApplyResult, InfrActiveEnvList } from '../shared/infrActiveEnv';
import type { StartEnvResult } from '../shared/infrEnvStart';
import type { DockerExecResult } from '../shared/containerCommandSuggestions';
import type {
  WshClearCacheResult,
  WshInstallerListResult,
  WshUpdateApplyResult,
  WshUpdateInspectResult,
  WshUpdatePrepareResult,
  WshUpdateProbeResult,
  WshUpdateProgress,
  WshUpdateRequest
} from '../shared/wshUpdate';
import type { InfrEnvironmentsResult } from '../shared/infrWinthorVersion';
import type {
  TerminalCreateRequest,
  TerminalDataEvent,
  TerminalExitEvent,
  TerminalProfile,
  TerminalSessionInfo
} from '../shared/terminalTypes';
import type {
  AppSettings,
  UsageDays,
  AiUsagePeriod,
  AiUsageReport,
  UsageSummary,
  UsageSummaryQuery,
  FeedbackState,
  UsageReportStatus,
  UsageReportResult,
  FeedbackSubmitResult,
  KarafDeployRequest,
  KarafDeployHistoryEntry,
  EnvironmentLog,
  PortStatus,
  ServiceStatus,
  ProcessStatus,
  TrackedServiceConfig,
  TrackedProcessConfig,
  EnvironmentAutomationConfig,
  AutomationProfile,
  AutomationStep,
  ProfileExecutionResult,
  GitProjectInfo,
  GitBranchPublishStatus,
  RoutineItem,
  RoutineLaunchResult,
  KarafWtaStatusResult,
  RoutineRequirementsResult,
  WtaMigrationsSearchResult,
  WtaMigrationsUpdateResult,
  PomInfo,
  PathStatusInfo,
  SelectFileOptions,
  SystemAppInfo,
  DocSearchResult,
  DocsIndexStatus,
  ConfluenceSourceConfig,
  JiraSourceConfig,
  DocsIndexProgress,
  DocSyncProgress,
  DocSyncResult,
  DatabaseConnectionConfig,
  QueryResult,
  DbObjectsResult,
  DbObjectType,
  DbSessionQueryResult,
  DbSessionState,
  ObjectDdlResult,
  TableDetails,
  DockerContainerInfo,
  DockerContainerInspect,
  DockerDaemonStatus,
  WslDistroInfo,
  ContainerEnvironment,
  OracleMaintenanceResult,
  OracleDataPumpParams,
  WslDumpFileInfo,
  WshPrerequisiteStatus,
  WslSnapshotFileInfo,
  WslSnapshotActionResult,
  WslActionResult,
  InfrDockerScriptStatus,
  NetworkIpInfo,
  ExplainPlanResult,
  OracleTracerFilter,
  OracleActiveSessionsResult,
  OracleRecentStatementsResult,
  OracleCaptureOptions,
  OracleCaptureState,
  KarafBundleInfo,
  KarafFeatureInfo,
  KarafBundleDetails,
  BundleDependencyCheckResult,
  InstallBundleRequest,
  ReinstallBundleRequest,
  UpdateBundleVersionRequest,
  Routine801CatalogResponse,
  Routine801InstallRequest,
  DelphiInstallation,
  DelphiProject,
  DelphiBuildRequest,
  DelphiBuildResult,
  DelphiPipelineRequest,
  DelphiPipelineResult,
  Routine801InstallResult,
  GitCommitInfo,
  GitFileStatus,
  GitDiffResult,
  GitCommandResult,
  SystemMetrics,
  HttpHealthResult,
  HttpProbeRequest,
  HttpProbeResult,
  DeployProfile,
  DeployStep,
  DeployProfileHistoryEntry,
  DeployProgressEvent,
  OsgiResolutionDiagnosticSummary,
  DbSchemaRelations,
  DbTableColumnsResult,
  DbTablesResult,
  DockerContainerStats,
  ComposeServiceStatus,
  LogWatchStatus,
  LogChunkEvent,
  UpdateStatus,
  BackupConfig,
  BackupResult,
  BackupFileInfo,
  BackupHistoryEntry,
  BackupWebhookConfig,
  LlmProviderConfig,
  LlmChatRequest,
  LlmChatResponse,
  LlmTestResult,
  LlmRagQueryRequest,
  LlmRagQueryResponse,
  TraceSummary,
  TraceDetails,
  ApmFilter,
  ApmReceiverStatus,
  ApmReceiverPortChangeResult,
  ObservabilityOverview,
  ServiceMetricsSummary
} from '../shared/types';

export interface ElectronAPI {
  // Diálogos Nativos do Sistema & Verificação de Caminhos
  selectDirectory: (defaultPath?: string) => Promise<string | null>;
  selectFile: (options?: SelectFileOptions) => Promise<string | null>;
  checkPath: (targetPath: string) => Promise<PathStatusInfo>;
  autoDetectPaths: () => Promise<Partial<AppSettings>>;
  getAppInfo: () => Promise<SystemAppInfo>;
  getChangelog: () => Promise<string | null>;
  getMcpDocs: () => Promise<string>;

  // Gestor de Ambiente
  checkAdmin: () => Promise<boolean>;
  getServicesStatus: (customServices?: TrackedServiceConfig[]) => Promise<ServiceStatus[]>;
  getProcessesStatus: (customProcesses?: TrackedProcessConfig[]) => Promise<ProcessStatus[]>;
  checkPorts: () => Promise<PortStatus[]>;
  startService: (name: string) => Promise<boolean>;
  stopService: (name: string) => Promise<boolean>;
  batchStartServices: (serviceNames: string[]) => Promise<Record<string, boolean>>;
  batchStopServices: (serviceNames: string[]) => Promise<Record<string, boolean>>;
  batchKillProcesses: (processNames: string[]) => Promise<Record<string, boolean>>;
  launchIntelliJ: () => Promise<boolean>;
  launchServerDebug: () => Promise<boolean>;
  resetEnvironment: (
    options?: 'embedded' | 'external' | EnvironmentAutomationConfig
  ) => Promise<{ success: boolean; logs: EnvironmentLog[]; error?: string }>;
  onEnvLog: (callback: (log: EnvironmentLog) => void) => () => void;

  // Perfis de Automação & Workflows
  runProfile: (profile: AutomationProfile) => Promise<ProfileExecutionResult>;
  stopProfile: (profile: AutomationProfile) => Promise<{ success: boolean; logs: EnvironmentLog[] }>;
  runProfileStep: (step: AutomationStep, profileName?: string) => Promise<boolean>;
  stopProfileStep: (step: AutomationStep) => Promise<boolean>;
  restartProfileStep: (step: AutomationStep, profileName?: string) => Promise<boolean>;
  killPort: (port: number) => Promise<boolean>;
  saveProfiles: (profiles: AutomationProfile[], activeProfileId?: string) => Promise<AppSettings>;
  onProfileStepProgress: (callback: (data: { stepIndex: number; totalSteps: number; step: AutomationStep }) => void) => () => void;

  // Karaf Deployer & Console Embutido
  startEmbeddedKaraf: () => Promise<boolean>;
  sendKarafInput: (input: string) => Promise<boolean>;
  sendKarafInterrupt?: () => Promise<boolean>;
  stopEmbeddedKaraf: () => Promise<boolean>;
  isEmbeddedKarafRunning: () => Promise<boolean>;
  isKarafRunning: (sshPort?: number) => Promise<boolean>;
  onKarafStdout: (callback: (chunk: string) => void) => () => void;
  getKarafPersistedLogs: (maxChars?: number) => Promise<{ output: string }>;
  clearKarafPersistedLogs: () => Promise<{ success: boolean }>;

  // Terminal Integrado (PowerShell, CMD, Git Bash, WSL, Bash, SSH)
  listTerminalProfiles: () => Promise<TerminalProfile[]>;
  createTerminalSession: (req: TerminalCreateRequest) => Promise<TerminalSessionInfo>;
  sendTerminalInput: (sessionId: string, input: string) => Promise<boolean>;
  interruptTerminalSession: (sessionId: string) => Promise<boolean>;
  closeTerminalSession: (sessionId: string) => Promise<boolean>;
  onTerminalData: (callback: (event: TerminalDataEvent) => void) => () => void;
  onTerminalExit: (callback: (event: TerminalExitEvent) => void) => () => void;
  deployKaraf: (request: KarafDeployRequest) => Promise<{ success: boolean; error?: string }>;
  buildAndDeployKaraf: (
    request: KarafDeployRequest,
    projectPath: string,
    skipTests?: boolean
  ) => Promise<{ success: boolean; error?: string }>;
  runMavenBuild: (
    projectPath: string,
    skipTests?: boolean
  ) => Promise<{ code: number; stdout: string; stderr: string }>;
  execKarafDiagnostic: (command: string) => Promise<{ code: number; stdout: string; stderr: string }>;
  abortKarafDiagnostic?: () => Promise<boolean>;
  getKarafDeployHistory: () => Promise<KarafDeployHistoryEntry[]>;
  onKarafDeployResult: (callback: (result: { success: boolean; error?: string }) => void) => () => void;
  onKarafBuildResult: (callback: (result: { code: number; stdout: string; stderr: string }) => void) => () => void;
  onDocsReindexComplete: (callback: (status: DocsIndexStatus) => void) => () => void;

  parsePom: (projectPath: string) => Promise<PomInfo | null>;
  onKarafLogChunk: (callback: (chunk: string) => void) => () => void;

  // Karaf Deployer & Bundles
  listKarafBundles: (credentials?: { user?: string; pass?: string; port?: number }) => Promise<KarafBundleInfo[]>;
  manageKarafBundle: (
    action: 'start' | 'stop' | 'restart' | 'uninstall' | 'refresh' | 'resolve',
    bundleId: string,
    credentials?: { user?: string; pass?: string; port?: number }
  ) => Promise<{ success: boolean; output: string }>;
  manageKarafBundlesBatch: (
    action: 'start' | 'stop' | 'restart' | 'uninstall' | 'refresh' | 'resolve',
    bundleIds: string[],
    credentials?: { user?: string; pass?: string; port?: number }
  ) => Promise<{ success: boolean; output: string; processedCount: number }>;
  getKarafLog: (
    lines?: number,
    credentials?: { user?: string; pass?: string; port?: number }
  ) => Promise<{ success: boolean; output: string }>;
  getKarafBundleDetails: (
    bundleId: string,
    credentials?: { user?: string; pass?: string; port?: number }
  ) => Promise<KarafBundleDetails | null>;
  checkKarafBundleDeps: (
    bundleId: string,
    credentials?: { user?: string; pass?: string; port?: number }
  ) => Promise<BundleDependencyCheckResult>;
  checkKarafInstallDeps: (
    target: { location?: string; symbolicName?: string; version?: string },
    credentials?: { user?: string; pass?: string; port?: number }
  ) => Promise<BundleDependencyCheckResult>;
  installKarafBundle: (
    request: InstallBundleRequest
  ) => Promise<{ success: boolean; bundleId?: string; state?: string; diag?: string; output: string }>;
  uninstallKarafBundle: (
    bundleId: string,
    credentials?: { user?: string; pass?: string; port?: number }
  ) => Promise<{ success: boolean; output: string }>;
  reinstallKarafBundle: (
    request: ReinstallBundleRequest
  ) => Promise<{ success: boolean; state?: string; diag?: string; output: string }>;
  updateKarafBundleVersion: (
    request: UpdateBundleVersionRequest
  ) => Promise<{ success: boolean; output: string }>;
  listKarafFeatures: (
    credentials?: { user?: string; pass?: string; port?: number }
  ) => Promise<KarafFeatureInfo[]>;
  uninstallKarafFeature: (
    featureName: string,
    version?: string,
    credentials?: { user?: string; pass?: string; port?: number }
  ) => Promise<{ success: boolean; output: string }>;
  installKarafFeature: (
    featureName: string,
    version?: string,
    credentials?: { user?: string; pass?: string; port?: number }
  ) => Promise<{ success: boolean; output: string }>;

  // Rotina 801 - Atualização e Instalação de Serviços Web Oficiais
  routine801GetInstallations: (customUrl?: string) => Promise<Routine801CatalogResponse>;
  routine801GetUpdates: (customUrl?: string) => Promise<Routine801CatalogResponse>;
  routine801CheckServer: (customUrl?: string) => Promise<{ ok: boolean; status: number; message: string; url: string }>;
  routine801GetInstalled: (serverUrl?: string) => Promise<Routine801InstalledResult>;
  routine801Plan: (request: Routine801PlanRequest) => Promise<Routine801PlanResult>;
  routine801Verify: (request: Routine801VerifyRequest) => Promise<Routine801VerifyResult>;
  routine801InstallFeatures: (request: Routine801InstallRequest) => Promise<Routine801InstallResult>;

  // Build Delphi (MSBuild) e pipeline compilar → publicar → abrir
  delphiDetectInstallations: () => Promise<DelphiInstallation[]>;
  delphiFindProjects: (root?: string) => Promise<DelphiProject[]>;
  delphiBuild: (request: DelphiBuildRequest) => Promise<DelphiBuildResult>;
  delphiRunPipeline: (request: DelphiPipelineRequest) => Promise<DelphiPipelineResult>;
  delphiCancelBuild: () => Promise<{ success: boolean }>;
  onDelphiLogChunk: (callback: (chunk: string) => void) => () => void;

  // Perfis de Deploy (Karaf / Docker / Comando Genérico)
  runDeployProfile: (
    profile: DeployProfile
  ) => Promise<{ success: boolean; error?: string; resolutionDiagnostic?: OsgiResolutionDiagnosticSummary }>;
  runDeployStep: (
    step: DeployStep,
    profileName?: string
  ) => Promise<{ success: boolean; error?: string; resolutionDiagnostic?: OsgiResolutionDiagnosticSummary }>;
  abortDeploy: () => Promise<{ success: boolean }>;
  getDeployProfileHistory: () => Promise<DeployProfileHistoryEntry[]>;
  clearDeployProfileHistory: () => Promise<{ success: boolean }>;
  onDeployLogChunk: (callback: (chunk: string) => void) => () => void;
  onDeployStepProgress: (callback: (data: DeployProgressEvent) => void) => () => void;

  // Git & Azure DevOps
  listProjects: () => Promise<GitProjectInfo[]>;
  getProjectInfo: (projectPath: string) => Promise<GitProjectInfo | null>;
  buildPrUrl: (projectPath: string, targetBranch?: string) => Promise<string | null>;
  execGitCommand: (
    projectPath: string,
    command: 'fetch' | 'pull' | 'status' | 'stash' | 'stash-pop'
  ) => Promise<GitCommandResult>;
  checkoutBranch: (projectPath: string, branchName: string, createNew?: boolean, baseBranch?: string) => Promise<GitCommandResult>;
  commitAndPush: (projectPath: string, message: string) => Promise<GitCommandResult>;
  getBranchPublishStatus: (projectPath: string) => Promise<GitBranchPublishStatus | null>;
  publishBranch: (projectPath: string) => Promise<GitCommandResult>;
  getCommitHistory: (projectPath: string, limit?: number) => Promise<GitCommitInfo[]>;
  getGitStatusDetails: (projectPath: string) => Promise<GitFileStatus[]>;
  getGitDiff: (projectPath: string, targetFile?: string) => Promise<GitDiffResult>;
  /** Alterações pendentes por caminho de repositório (roda git status em lote; chamar sob demanda). */
  getGitUncommittedCounts: () => Promise<Record<string, number>>;
  getGitUnpushedCounts: () => Promise<Record<string, number>>;
  openExternal: (url: string) => Promise<boolean>;

  // Catálogo de Rotinas
  listRoutines: () => Promise<RoutineItem[]>;
  launchRoutine: (fullPath: string, forceDirect?: boolean) => Promise<RoutineLaunchResult>;
  checkRoutineKarafStatus: () => Promise<KarafWtaStatusResult>;
  getRoutineRequirements: (fullPath: string) => Promise<RoutineRequirementsResult>;
  searchWtaMigrations: (query: string, page?: number) => Promise<WtaMigrationsSearchResult>;
  updateWtaMigrations: (nomes: string[]) => Promise<WtaMigrationsUpdateResult>;
  launchMappedProgram: (id: string) => Promise<boolean>;
  toggleFavoriteRoutine: (id: string) => Promise<AppSettings>;

  // Índice de Documentação (RAG local)
  reindexDocs: () => Promise<DocsIndexStatus>;
  searchDocs: (query: string, options?: { sourceLabel?: string; topK?: number }) => Promise<DocSearchResult[]>;
  getDocsIndexStatus: () => Promise<DocsIndexStatus>;
  testConfluenceConnection: (config: ConfluenceSourceConfig) => Promise<{ success: boolean; message: string }>;
  testJiraConnection: (config: JiraSourceConfig) => Promise<{ success: boolean; message: string }>;
  openDocFile: (filePath: string, mode?: 'editor' | 'folder') => Promise<boolean>;
  readDocContent: (filePath: string) => Promise<string | null>;
  onDocsIndexProgress: (callback: (progress: DocsIndexProgress) => void) => () => void;
  syncDocs: (targetId?: string) => Promise<DocSyncResult[]>;
  onDocSyncProgress: (callback: (progress: DocSyncProgress) => void) => () => void;

  // Configurações
  getSettings: () => Promise<AppSettings>;
  saveSettings: (settings: Partial<AppSettings>) => Promise<AppSettings>;
  exportSettings: (sanitizePasswords?: boolean) => Promise<string>;
  getUsageSummary: (query?: UsageSummaryQuery) => Promise<UsageSummary>;
  getUsageDays: () => Promise<UsageDays>;
  getAiUsage: (period?: AiUsagePeriod) => Promise<AiUsageReport>;
  clearUsageMetrics: () => Promise<void>;
  getUsageReportStatus: () => Promise<UsageReportStatus>;
  getUsageReportExport: () => Promise<{ filename: string; content: string }>;
  sendUsageReportNow: () => Promise<UsageReportResult>;
  writeUsageReportShared: () => Promise<UsageReportResult>;
  getFeedbackState: () => Promise<FeedbackState>;
  submitFeedback: (input: unknown) => Promise<FeedbackSubmitResult>;
  removeFeedback: (id: string) => Promise<boolean>;
  clearFeedback: () => Promise<void>;
  shouldAskFeedback: () => Promise<boolean>;
  dismissFeedbackPrompt: () => Promise<void>;
  importSettings: (jsonString: string) => Promise<{ success: boolean; error?: string; settings?: AppSettings; warnings?: string[] }>;

  // IA & Provedores LLM (BYOK - Bring Your Own Key)
  testLlmConnection: (config: LlmProviderConfig) => Promise<LlmTestResult>;
  llmChat: (request: LlmChatRequest) => Promise<LlmChatResponse>;
  askDocsWithAi: (request: LlmRagQueryRequest) => Promise<LlmRagQueryResponse>;

  // Banco de Dados (Oracle, MySQL, Postgres)
  testDbConnection: (config: DatabaseConnectionConfig) => Promise<{ success: boolean; message: string; version?: string }>;
  executeDbQuery: (config: DatabaseConnectionConfig, sql: string, maxRows?: number, binds?: Record<string, any>) => Promise<QueryResult>;
  /** Especificação de uma tabela/view (colunas, constraints, índices, triggers), DDL e lista de objetos do schema. */
  getDbTableDetails: (config: DatabaseConnectionConfig, tableName: string) => Promise<TableDetails>;
  /** Chaves primárias e estrangeiras do schema inteiro, e as tabelas que têm uma coluna com certo nome. */
  getDbSchemaRelations: (config: DatabaseConnectionConfig) => Promise<DbSchemaRelations>;
  listDbTablesWithColumn: (config: DatabaseConnectionConfig, column: string) => Promise<DbTablesResult>;
  /** Compara uma tabela (ou um registro) entre dois lados. Só leitura. */
  compareDbTables: (request: DbCompareRequest) => Promise<DbCompareResult>;
  searchDbCode: (config: DatabaseConnectionConfig, request: DbCodeSearchRequest) => Promise<DbCodeSearchResult>;
  listInvalidDbObjects: (config: DatabaseConnectionConfig) => Promise<DbInvalidObjectsResult>;
  listDbLocks: (config: DatabaseConnectionConfig) => Promise<DbLocksResult>;
  recompileDbObject: (config: DatabaseConnectionConfig, ref: DbObjectRef) => Promise<DbRecompileResult>;
  getDbObjectDdl: (config: DatabaseConnectionConfig, objectType: DbObjectType, objectName: string) => Promise<ObjectDdlResult>;
  listDbObjects: (config: DatabaseConnectionConfig) => Promise<DbObjectsResult>;
  /** Sessão dedicada do editor SQL: conexão própria com auto-commit/manual, commit, rollback e cancelamento. */
  openDbSession: (config: DatabaseConnectionConfig, autoCommit?: boolean) => Promise<DbSessionState>;
  executeDbSession: (sessionId: string, sql: string, maxRows?: number, binds?: Record<string, any>) => Promise<DbSessionQueryResult>;
  insertDbSessionRows: (sessionId: string, batch: DbImportBatch) => Promise<DbImportBatchResult>;
  commitDbSession: (sessionId: string) => Promise<DbSessionState>;
  rollbackDbSession: (sessionId: string) => Promise<DbSessionState>;
  setDbSessionAutoCommit: (sessionId: string, autoCommit: boolean) => Promise<DbSessionState>;
  cancelDbSession: (sessionId: string) => Promise<DbSessionState>;
  closeDbSession: (sessionId: string) => Promise<void>;
  explainDbPlan: (config: DatabaseConnectionConfig, sql: string) => Promise<ExplainPlanResult>;
  listDbTables: (config: DatabaseConnectionConfig) => Promise<DbTablesResult>;
  getDbTableColumns: (config: DatabaseConnectionConfig, tableName: string) => Promise<DbTableColumnsResult>;
  insertDbRow: (config: DatabaseConnectionConfig, tableName: string, values: Record<string, any>, sessionId?: string) => Promise<QueryResult>;
  updateDbRow: (config: DatabaseConnectionConfig, tableName: string, changes: Record<string, any>, where: Record<string, any>, sessionId?: string) => Promise<QueryResult>;
  deleteDbRow: (config: DatabaseConnectionConfig, tableName: string, where: Record<string, any>, sessionId?: string) => Promise<QueryResult>;
  getOracleActiveSessions: (config: DatabaseConnectionConfig, filter?: OracleTracerFilter) => Promise<OracleActiveSessionsResult>;
  getOracleRecentStatements: (config: DatabaseConnectionConfig, filter?: OracleTracerFilter) => Promise<OracleRecentStatementsResult>;
  startOracleCapture: (config: DatabaseConnectionConfig, options: OracleCaptureOptions) => Promise<OracleCaptureState>;
  stopOracleCapture: (connectionId: string) => Promise<OracleCaptureState>;
  clearOracleCapture: (connectionId: string) => Promise<OracleCaptureState>;
  getOracleCaptureState: (connectionId: string) => Promise<OracleCaptureState>;
  runDbBackup: (
    config: DatabaseConnectionConfig,
    destinationFolder: string,
    oracleDirectory?: string,
    compress?: boolean,
    useCustomCommand?: boolean,
    customCommand?: string
  ) => Promise<BackupResult>;
  listDbBackups: (destinationFolder: string) => Promise<BackupFileInfo[]>;
  saveDbBackupConfig: (config: BackupConfig) => Promise<{ success: boolean; message: string }>;
  restoreDbBackup: (config: DatabaseConnectionConfig, filePath: string) => Promise<BackupResult>;
  listDbBackupHistory: (connectionId?: string) => Promise<BackupHistoryEntry[]>;
  /** `sourceConnectionId`: conexão que gerou o backup; o drill recusa rodar sobre ela. */
  runDbRestoreDrill: (scratchConnection: DatabaseConnectionConfig, filePath: string, sourceConnectionId?: string) => Promise<BackupResult>;
  testBackupWebhook: (webhook: BackupWebhookConfig) => Promise<{ success: boolean; message: string }>;
  onBackupScheduleResult: (callback: (data: { connectionName: string; result: BackupResult }) => void) => () => void;

  // Gerenciador de Containers (Docker / Podman / WSL)
  listWslDistros?: () => Promise<WslDistroInfo[]>;
  startWslDockerDaemon?: (distro: string) => Promise<WslActionResult>;
  terminateWslDistro?: (distro: string) => Promise<boolean>;
  openWslTerminal?: (distro: string) => Promise<boolean>;
  getWslDistroIp?: (distro?: string) => Promise<string | null>;
  openWslDumpsFolder?: (distro?: string) => Promise<{ success: boolean; path: string; error?: string }>;
  listWslDmpFiles?: (distro?: string) => Promise<WslDumpFileInfo[]>;
  generateMd5?: (text: string) => Promise<{ lower: string; upper: string }>;
  checkWshPrerequisites?: (distro?: string) => Promise<WshPrerequisiteStatus[]>;
  inspectWshUpdate?: (req: WshUpdateRequest) => Promise<WshUpdateInspectResult>;
  probeWshInstaller?: (version: string) => Promise<WshUpdateProbeResult>;
  listWshInstallers?: () => Promise<WshInstallerListResult>;
  clearWshUpdateCache?: () => Promise<WshClearCacheResult>;
  prepareWshUpdate?: (req: WshUpdateRequest) => Promise<WshUpdatePrepareResult>;
  applyWshUpdate?: (req: WshUpdateRequest) => Promise<WshUpdateApplyResult>;
  rollbackWshUpdate?: (req: WshUpdateRequest & { backup?: string }) => Promise<WshUpdateApplyResult>;
  onWshUpdateProgress?: (callback: (progress: WshUpdateProgress) => void) => () => void;
  openWslOptFolder?: (distro?: string) => Promise<{ success: boolean; path: string; error?: string }>;
  getWslSnapshotsDir?: () => Promise<string>;
  setWslSnapshotsDir?: (dir: string) => Promise<boolean>;
  listWslSnapshots?: (dir?: string) => Promise<WslSnapshotFileInfo[]>;
  importWslSnapshot?: (params: { distroName: string; installDir: string; tarPath: string }) => Promise<WslSnapshotActionResult>;
  exportWslSnapshot?: (params: { distroName: string; outputPath: string }) => Promise<WslSnapshotActionResult>;
  unregisterWslDistro?: (distroName: string) => Promise<WslSnapshotActionResult>;
  checkInfrDockerScripts?: (customPath?: string) => Promise<InfrDockerScriptStatus[]>;
  runInfrSetupScript?: (scriptType: 'oracle' | 'wta' | 'wsh' | 'version', options: any) => Promise<{ success: boolean; output: string }>;
  listInfrEnvironments?: (distro?: string) => Promise<InfrEnvironmentsResult>;
  getInfrEnvTemplate?: (params: { distro?: string; from: string }) => Promise<InfrEnvTemplate>;
  saveInfrEnvFiles?: (req: InfrEnvSaveRequest) => Promise<InfrManifestSaveResult>;
  previewInfrVersion?: (req: InfrVersionPreviewRequest) => Promise<InfrVersionPreview>;
  saveInfrVersionManifest?: (req: InfrManifestSaveRequest) => Promise<InfrManifestSaveResult>;
  checkInfrEnvironment?: (params: { distro?: string; name: string }) => Promise<InfrEnvCheck>;
  buildInfrDiagnostic?: (req: InfrDiagnosticRequest) => Promise<InfrDiagnosticResult>;
  checkInfrOrigin?: (req: { distro?: string; infrPath?: string; fromEnv: string }) => Promise<InfrOriginCheck>;
  checkInfrFirstSteps?: (req: { distro?: string; infrPath?: string; version?: string }) => Promise<InfrFirstStepsResult>;
  runInfrFirstStepsAction?: (req: InfrFirstStepsActionRequest) => Promise<{ success: boolean; output: string }>;
  listInfrActiveEnvironments?: (distro?: string) => Promise<InfrActiveEnvList>;
  applyInfrActiveEnvironment?: (req: { distro?: string; name: string }) => Promise<InfrActiveEnvApplyResult>;
  clearInfrActiveEnvironment?: () => Promise<{ success: boolean }>;
  startInfrEnvironment?: (req: { distro?: string; name: string }) => Promise<StartEnvResult>;
  fixInfrContainer?: (req: { distro?: string; name: string; role: InfrRole; action: 'start' | 'restart' }) => Promise<{ success: boolean; output: string }>;
  openInfrCheckTerminal?: (req: { distro?: string; name: string; id: InfrCheckCommandId; wtaPort?: number }) => Promise<{ success: boolean; output: string }>;
  setDockerTargetWslDistro?: (distro: string | null) => Promise<DockerDaemonStatus>;
  getContainerEnvironments?: () => Promise<{ environments: ContainerEnvironment[]; snapshotsDir?: string }>;
  saveContainerEnvironment?: (env: ContainerEnvironment) => Promise<boolean>;
  deleteContainerEnvironment?: (id: string) => Promise<boolean>;
  startContainerSequence?: (
    containers: { name: string; delay?: number }[]
  ) => Promise<{ success: boolean; started: string[]; failed?: string; error?: string }>;
  onContainerSequenceProgress?: (
    callback: (step: { currentName: string; index: number; total: number; waitingSeconds?: number; message?: string }) => void
  ) => () => void;

  // Ferramentas de Manutenção Oracle (INFR-Docker)
  execOracleHealth?: (
    containerName: string,
    schema?: string,
    fix?: boolean,
    user?: string,
    password?: string
  ) => Promise<OracleMaintenanceResult>;
  openOracleSqlPlus?: (containerName: string, user?: string, password?: string) => Promise<boolean>;
  execOracleDataPump?: (params: OracleDataPumpParams) => Promise<OracleMaintenanceResult>;
  openWtaKarafClient?: (containerName: string) => Promise<boolean>;

  getDockerStatus: () => Promise<DockerDaemonStatus>;
  listDockerContainers: () => Promise<DockerContainerInfo[]>;
  startDockerContainer: (containerId: string) => Promise<boolean>;
  stopDockerContainer: (containerId: string) => Promise<boolean>;
  restartDockerContainer: (containerId: string) => Promise<boolean>;
  pauseDockerContainer: (containerId: string) => Promise<boolean>;
  unpauseDockerContainer: (containerId: string) => Promise<boolean>;
  inspectDockerContainer: (containerId: string) => Promise<DockerContainerInspect | null>;
  pruneDockerContainers: () => Promise<{ success: boolean; output: string }>;
  /** `since`: `5m`, `1h` ou data ISO (`docker logs --since`); outros valores são ignorados. */
  getDockerLogs: (containerId: string, lines?: number, since?: string) => Promise<string>;
  /** Só no Electron: `docker logs -f`. No navegador não existe e a tela volta ao polling. */
  startDockerLogStream?: (containerId: string, tail?: number, since?: string) => Promise<{ streamId: string }>;
  stopDockerLogStream?: (streamId: string) => Promise<boolean>;
  onDockerLogStreamData?: (callback: (data: { streamId: string; chunk: string }) => void) => () => void;
  onDockerLogStreamEnd?: (callback: (data: { streamId: string; code: number | null }) => void) => () => void;
  /**
   * Console do container. No Electron aceita texto livre; no navegador só `{ suggestionId }` de leitura do
   * catálogo (ADR 0005).
   */
  execInDockerContainer?: (
    runId: string,
    req: { containerId: string; command?: string; shell?: string; suggestionId?: string }
  ) => Promise<DockerExecResult>;
  cancelDockerExec?: (runId: string) => Promise<boolean>;
  onDockerExecOutput?: (callback: (data: { runId: string; chunk: string }) => void) => () => void;
  removeDockerContainer: (containerId: string) => Promise<boolean>;
  getDockerContainerStats: () => Promise<DockerContainerStats[]>;
  openDockerContainerTerminal: (containerId: string, shell?: string) => Promise<boolean>;
  dockerComposeUp: (
    composeFilePath: string,
    options?: { profile?: string; detach?: boolean; build?: boolean }
  ) => Promise<{ code: number; stdout: string; stderr: string }>;
  dockerComposeDown: (
    composeFilePath: string,
    options?: { profile?: string; volumes?: boolean }
  ) => Promise<{ code: number; stdout: string; stderr: string }>;
  dockerComposeRestart: (
    composeFilePath: string,
    options?: { profile?: string }
  ) => Promise<{ code: number; stdout: string; stderr: string }>;
  dockerComposeLogs: (
    composeFilePath: string,
    options?: { profile?: string; lines?: number }
  ) => Promise<string>;
  dockerComposeStatus: (composeFilePath: string, profile?: string) => Promise<ComposeServiceStatus[]>;
  onDockerComposeLogChunk: (callback: (chunk: string) => void) => () => void;

  // Rede & Detecção de IPs (Local e WSL)
  getNetworkIps: () => Promise<NetworkIpInfo>;
  checkHttpHealth: (url: string, timeoutMs?: number) => Promise<HttpHealthResult>;
  probeHttpEndpoint: (req: HttpProbeRequest) => Promise<HttpProbeResult>;

  // Métricas do Sistema
  getSystemMetrics: () => Promise<SystemMetrics>;
  /** Clima da tela de início pelo Open-Meteo (só o nome da cidade sai da máquina) */
  getWeather?: (city: string) => Promise<WeatherReport>;
  /** Jira da tela de início (em andamento, prazos, onde parei, horas da semana e sprint), com a fonte Jira da Documentação */
  getJiraToday?: (force?: boolean) => Promise<JiraTodayReport>;

  // Leitor e Monitor de Logs em Tempo Real (Tail -f)
  startLogWatch: (
    sourceId: string,
    filePath: string,
    initialLines?: number,
    encoding?: string
  ) => Promise<{ status: LogWatchStatus; initialLines: string[] }>;
  stopLogWatch: (sourceId: string) => Promise<boolean>;
  checkLogFile: (filePath: string, sourceId?: string) => Promise<LogWatchStatus>;
  clearLogFile: (filePath: string) => Promise<boolean>;
  onLogChunk: (callback: (event: LogChunkEvent) => void) => () => void;

  // Auto-update (electron-updater / GitHub Releases) — só existe no app desktop, ausente no modo navegador/servidor
  checkForUpdate?: () => Promise<void>;
  downloadUpdate?: () => Promise<void>;
  installUpdate?: () => Promise<void>;
  onUpdateStatus?: (callback: (status: UpdateStatus) => void) => () => void;

  // APM & Observabilidade (OpenTelemetry / SigNoz)
  getApmOverview: (filter?: ApmFilter) => Promise<ObservabilityOverview>;
  getApmTraces: (filter?: ApmFilter) => Promise<TraceSummary[]>;
  getApmTraceDetails: (traceId: string) => Promise<TraceDetails | null>;
  getApmServices: () => Promise<ServiceMetricsSummary[]>;
  getApmReceiverStatus: () => Promise<ApmReceiverStatus>;
  clearApmTraces: () => Promise<{ success: boolean }>;
  changeApmReceiverPort: (port: number) => Promise<ApmReceiverPortChangeResult>;
  onApmNewTrace: (callback: (trace: TraceSummary) => void) => () => void;
}

declare global {
  interface Window {
    electronAPI: ElectronAPI;
  }
}
