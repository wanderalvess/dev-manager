import express from 'express';
import { maskDiagnostic } from '../shared/infrDiagnostic';
import { resolveReadOnlyExec } from '../main/services/docker/dockerExec';
import cors from 'cors';
import http from 'http';
import { WebSocketServer, WebSocket } from 'ws';
import path from 'path';
import fs from 'fs';
import os from 'os';
import dotenv from 'dotenv';
import { fileURLToPath } from 'url';
import { ConfigService, getAppDataDir } from '../main/services/ConfigService';
import { KarafService } from '../main/services/KarafService';
import { WindowsService } from '../main/services/WindowsService';
import { GitAzureService } from '../main/services/GitAzureService';
import { RoutinesService } from '../main/services/RoutinesService';
import { DocsIndexService, DocSyncService } from '../main/services/DocsIndexService';
import { DatabaseService } from '../main/services/DatabaseService';
import { OracleTracerCaptureService } from '../main/services/OracleTracerCaptureService';
import { BackupService } from '../main/services/BackupService';
import { BackupSchedulerService } from '../main/services/BackupSchedulerService';
import { readPackageVersion } from '../main/utils/packageVersion';
import { mergeBackupConfig, validateBackupConfig } from '../main/utils/backupConfigUtils';
import { DockerService } from '../main/services/DockerService';
import { wslService } from '../main/services/WslService';
import { InfrVersionService } from '../main/services/infr/InfrVersionService';
import { InfrEnvCheckService } from '../main/services/infr/InfrEnvCheckService';
import { InfrDiagnosticService } from '../main/services/infr/InfrDiagnosticService';
import { WeatherService } from '../main/services/WeatherService';
import { JiraTodayService } from '../main/services/JiraTodayService';
import { JiraIssueVersionsService } from '../main/services/routines/JiraIssueVersionsService';
import { TerminalServerService } from '../main/services/TerminalServerService';
import { InfrOriginCheckService } from '../main/services/infr/InfrOriginCheckService';
import { InfrFirstStepsService } from '../main/services/infr/InfrFirstStepsService';
import { InfrFirstStepsActions } from '../main/services/infr/InfrFirstStepsActions';
import { InfrActiveEnvService } from '../main/services/infr/InfrActiveEnvService';
import { InfrStartCapture } from '../main/services/infr/InfrStartCapture';
import { InfrStartEnvService } from '../main/services/infr/InfrStartEnvService';
import { NetworkService } from '../main/services/NetworkService';
import { DeployService } from '../main/services/DeployService';
import { LogWatcherService } from '../main/services/LogWatcherService';
import { KarafLogPersistenceService } from '../main/services/KarafLogPersistenceService';
import { ConfluenceSource } from '../main/services/docSources/ConfluenceSource';
import { JiraSource } from '../main/services/docSources/JiraSource';
import { LlmService } from '../main/services/LlmService';
import { AiUsageService } from '../main/services/AiUsageService';
import { Routine801Service } from '../main/services/Routine801Service';
import { Routine801PlanService } from '../main/services/routine801/Routine801PlanService';
import {
  ApmService,
  ApmIngestError,
  MAX_OTLP_BODY_BYTES,
  OTLP_TRACE_INGEST_PATHS,
  getApmReceiverHandlePath
} from '../main/services/ApmService';
import { QaRegressionService } from '../main/services/QaRegressionService';
import { QaPayloadService } from '../main/services/QaPayloadService';
import { TestRunnerService } from '../main/services/TestRunnerService';
import { TautAutomationService } from '../main/services/TautAutomationService';
import { HttpClientService } from '../main/services/HttpClientService';
import { IntegrationTraceService } from '../main/services/IntegrationTraceService';
import { createIntegrationRouter } from './routes/integrationRoutes';
import { createAuthLockoutRouter } from './routes/authLockoutRoutes';
import { createKnowledgeBaseRouter } from './routes/knowledgeBaseRoutes';
import { createTdnDocRouter } from './routes/tdnDocRoutes';
import { TdnDocService } from '../main/services/TdnDocService';
import { KnowledgeBaseService } from '../main/services/kb/KnowledgeBaseService';
import { createApiScenarioRouter } from './routes/apiScenarioRoutes';
import { createScenarioHistoryRouter } from './routes/scenarioHistoryRoutes';
import { ScenarioHistoryService } from '../main/services/ScenarioHistoryService';
import { ApiScenarioService } from '../main/services/ApiScenarioService';
import { TerminalSessionService } from '../main/services/TerminalSessionService';
import { createTerminalRouter } from './terminalRouter';
import { AuthLockoutTestService } from '../main/services/AuthLockoutTestService';
import { HttpCollectionService } from '../main/services/HttpCollectionService';
import { UsageMetricsService } from '../main/services/UsageMetricsService';
import { FeedbackService } from '../main/services/FeedbackService';
import { UsageReportService } from '../main/services/UsageReportService';
import { createUsageTrackingMiddleware } from './usageTracking';
import { createHttpClientRouter } from './routes/httpClientRoutes';
import { createAzurePipelineRouter } from './routes/azurePipelineRoutes';
import { createDatabaseCompareRouter } from './routes/databaseCompareRoutes';
import { createDatabaseCodeRouter } from './routes/databaseCodeRoutes';
import { createDelphiRouter } from './routes/delphiRoutes';
import { createKarafStreamRouter } from './routes/karafStreamRoutes';
import { createKarafInstallRouter, createLocalWinthorRouter } from './routes/karafInstallRoutes';
import { createDeployWorkspaceRouter } from './routes/deployWorkspaceRoutes';
import { createRoutine801PlanRouter } from './routes/routine801PlanRoutes';
import { createSupportTicketRouter } from './routes/supportTicketRoutes';
import { SupportTicketService } from '../main/services/SupportTicketService';
import { PomGraphService } from '../main/services/PomGraphService';
import { DelphiBuildService } from '../main/services/DelphiBuildService';
import { AzurePipelineService } from '../main/services/AzurePipelineService';
import {
  EnvironmentLog,
  KarafDeployRequest,
  AppSettings,
  AutomationProfile,
  AutomationStep,
  DocsIndexProgress,
  DocSyncProgress,
  DeployProfile,
  ApmFilter,
  RoutineDownloadRequest,
  BatchRoutineDownloadRequest
} from '../shared/types';
import { isValidIdentifier, isSafeKarafCommand, isSafeLocalPath } from '../main/utils/security';
import { z } from 'zod';
import {
  ApiKeyFailureLimiter,
  MIN_API_KEY_LENGTH,
  authorizeWebSocket,
  createApiKeyMiddleware,
  createLocalHostGuard,
  isAllowedOrigin,
  isWeakApiKey,
  jsonErrorHandler,
  securityHeaders,
  wrapAsyncRoutes
} from './httpSecurity';
import { trustSystemCertificates } from '../main/utils/systemCa';

trustSystemCertificates();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

if (typeof (globalThis as any).__dirname === 'undefined') {
  (globalThis as any).__dirname = __dirname;
}
if (typeof (globalThis as any).__filename === 'undefined') {
  (globalThis as any).__filename = __filename;
}

dotenv.config();

const repoRoot = path.resolve(__dirname, '../..');
const appVersion = readPackageVersion(repoRoot);

const app = express();
app.disable('x-powered-by');
app.use(securityHeaders);
const server = http.createServer(app);
const wss = new WebSocketServer({ server, path: '/ws' });

// Configuração segura de CORS (restrita ao localhost por padrão)
const allowedOrigins = process.env.ALLOWED_ORIGINS
  ? process.env.ALLOWED_ORIGINS.split(',').map((o) => o.trim())
  : ['http://localhost:5173', 'http://127.0.0.1:5173', 'http://localhost:3000', 'http://127.0.0.1:3000'];

app.use(
  cors((req, callback) => {
    if (isAllowedOrigin(req.headers.origin, req.headers.host, allowedOrigins, process.env.API_KEY?.trim())) {
      callback(null, { origin: true });
    } else {
      callback(Object.assign(new Error('Origem não permitida pela política de segurança CORS.'), { status: 403 }));
    }
  })
);

// As rotas de ingestão OTLP leem o corpo cru (Protobuf, payloads maiores que o limite padrão do JSON)
const jsonBodyParser = express.json();
app.use((req, res, next) => (OTLP_TRACE_INGEST_PATHS.includes(req.path) ? next() : jsonBodyParser(req, res, next)));

// Autenticação por API Key (opcional, mas fortemente recomendada quando o painel
// é exposto além de localhost — todas as rotas abaixo controlam serviços do SO,
// processos e execução de comandos locais).
const API_KEY = process.env.API_KEY?.trim();
const configuredHost = process.env.HOST || (process.env.DOCKER_CONTAINER ? '0.0.0.0' : '127.0.0.1');
const exposedBeyondLocalhost = configuredHost !== '127.0.0.1' && configuredHost !== 'localhost';
if (!API_KEY && exposedBeyondLocalhost) {
  console.error(
    '[Segurança] API_KEY não definida e HOST não está restrito a localhost. ' +
      'Este painel controla execução de comandos, serviços do SO e bancos de dados — ' +
      'expô-lo sem autenticação permitiria a qualquer host na rede executar comandos arbitrários. ' +
      'Defina API_KEY no .env antes de expor além de localhost.'
  );
  process.exit(1);
}
if (API_KEY && exposedBeyondLocalhost && isWeakApiKey(API_KEY)) {
  console.warn(
    `[Segurança] API_KEY fraca (menos de ${MIN_API_KEY_LENGTH} caracteres ou repetitiva) num painel exposto na rede. ` +
      'Gere uma chave forte, por exemplo com: openssl rand -hex 32'
  );
}

// Um limitador só para REST e WebSocket: errar a chave em um conta para o bloqueio do outro
const apiKeyLimiter = new ApiKeyFailureLimiter();
app.use(createLocalHostGuard(API_KEY));
app.use(createApiKeyMiddleware(API_KEY, apiKeyLimiter));
// Express 4 não captura rejeição de handler async: embrulha as rotas abaixo para um throw virar 500 JSON
wrapAsyncRoutes(app);

// Inicializa os serviços
const configService = new ConfigService();
const usageMetricsService = new UsageMetricsService(configService);
usageMetricsService.attachProcessHooks();
const feedbackService = new FeedbackService(configService, usageMetricsService);
const usageReportService = new UsageReportService(configService, usageMetricsService, { appVersion });
usageReportService.start();
// Depois da autenticação (requisição barrada não conta) e antes das rotas.
app.use(createUsageTrackingMiddleware(usageMetricsService));
const karafService = new KarafService(configService);
const databaseService = new DatabaseService(configService, { auditOrigin: 'servidor' });
const oracleTracerCaptureService = new OracleTracerCaptureService(databaseService);
const backupService = new BackupService(configService, databaseService);
// Mesma trava do app desktop: se os dois estiverem abertos, só um agenda os backups.
const backupSchedulerService = new BackupSchedulerService(
  configService,
  backupService,
  path.join(getAppDataDir(), 'backup-scheduler.lock')
);
backupSchedulerService.onResult = (connectionName, result) => {
  broadcastWs('backup:schedule-result', { connectionName, result });
};
backupSchedulerService.rescheduleAll();
const networkService = new NetworkService();
const windowsService = new WindowsService(configService, karafService, databaseService, networkService);
const gitAzureService = new GitAzureService(configService, karafService);
const routinesService = new RoutinesService(configService);
const docsIndexService = new DocsIndexService(configService, gitAzureService);
const docSyncService = new DocSyncService(configService, docsIndexService);
docsIndexService.onWatchReindexComplete = (status) => {
  broadcastWs('docs:reindex-complete', status);
};
if (configService.getSettings().autoReindexOnChange) {
  docsIndexService.startWatching();
}
const dockerService = new DockerService();
const deployService = new DeployService(configService, karafService, dockerService, windowsService, networkService);
const karafLogPersistenceService = new KarafLogPersistenceService();
const logWatcherService = new LogWatcherService();
const aiUsageService = new AiUsageService(configService);
const llmService = new LlmService(configService, docsIndexService, aiUsageService);
const routine801Service = new Routine801Service(configService, karafService);
const apmService = new ApmService(5000, { configService, queryHandleFile: getApmReceiverHandlePath() });
const qaRegressionService = new QaRegressionService(configService, databaseService);
const qaPayloadService = new QaPayloadService(configService, databaseService);
const testRunnerService = new TestRunnerService(configService, windowsService, karafService);
const tautAutomationService = new TautAutomationService(configService, databaseService, testRunnerService);
const httpCollectionService = new HttpCollectionService();
const httpClientService = new HttpClientService(httpCollectionService);
apmService.onNewTrace = (summary) => {
  broadcastWs('apm:new-trace', summary);
};
// Mesmo receptor OTLP dedicado do app desktop, para que as instruções da tela de APM valham também
// no modo web (porta de APM_OTLP_PORT ou, sem ela, a configurada no app). Em Docker a porta precisa
// ser publicada; alternativamente, os exportadores podem apontar para a própria porta do servidor
// (rota /v1/traces).
apmService
  .startReceiver(Number(process.env.APM_OTLP_PORT) || undefined, process.env.APM_OTLP_HOST || configuredHost)
  .catch((err) => {
    console.warn('[ApmService] Falha ao iniciar receptor OTLP:', err);
  });

// Gerenciamento de conexões WebSocket com proteção contra CSWSH (Cross-Site WebSocket Hijacking)
const wsClients = new Set<WebSocket>();

wss.on('connection', (ws, req) => {
  const origin = req.headers.origin;
  // Bloquear conexões cuja origem não pertença à lista de origens autorizadas
  if (!isAllowedOrigin(origin, req.headers.host, allowedOrigins, API_KEY)) {
    console.warn(`[Segurança] Conexão WebSocket bloqueada de origem não autorizada (CSWSH): ${origin}`);
    ws.close(1008, 'Origin not allowed');
    return;
  }

  // Exigir a mesma API key das rotas REST no handshake do WS. Sem isso, um cliente
  // que não seja navegador (e portanto não envia header Origin) conseguiria se
  // conectar direto e enviar karaf:input — execução de comando — contornando por
  // completo a autenticação por API key.
  const providedKey = new URL(req.url || '', 'http://localhost').searchParams.get('apiKey');
  const wsAuth = authorizeWebSocket(API_KEY, providedKey, req.socket.remoteAddress || 'desconhecido', apiKeyLimiter);
  if (!wsAuth.ok) {
    console.warn(`[Segurança] Conexão WebSocket rejeitada: ${wsAuth.reason}.`);
    ws.close(1008, wsAuth.reason);
    return;
  }

  wsClients.add(ws);

  ws.on('message', (message) => {
    try {
      const parsed = JSON.parse(message.toString());
      if (parsed.type === 'karaf:input' && typeof parsed.data === 'string') {
        karafService.sendEmbeddedInput(parsed.data);
      } else if (parsed.type === 'karaf:interrupt') {
        karafService.sendEmbeddedInterrupt();
      }
    } catch {
      // Mensagem não formatada em JSON
    }
  });

  ws.on('close', () => {
    wsClients.delete(ws);
  });
});

function broadcastWs(type: string, data: any) {
  const payload = JSON.stringify({ type, data });
  for (const client of wsClients) {
    if (client.readyState === WebSocket.OPEN) {
      client.send(payload);
    }
  }
}

// --- ROTAS DA API REST ---

// 1. Sistema & Verificação de Caminhos
app.get('/api/system/info', async (_req, res) => {
  const isAdmin = await windowsService.checkAdminPrivileges();

  res.json({
    appName: 'Hub Manager (Web/Docker)',
    appVersion,
    electronVersion: 'N/A (Docker Web Mode)',
    nodeVersion: process.version,
    chromeVersion: 'N/A',
    v8Version: process.versions.v8 || 'N/A',
    osPlatform: process.env.DOCKER_CONTAINER ? 'Docker (Linux)' : os.platform(),
    osRelease: os.release(),
    osArch: os.arch(),
    osHostname: os.hostname(),
    totalMemoryMb: Math.round(os.totalmem() / 1024 / 1024),
    freeMemoryMb: Math.round(os.freemem() / 1024 / 1024),
    configPath: configService.getConfigFilePath(),
    isAdmin
  });
});

app.get('/api/system/changelog', (_req, res) => {
  try {
    const candidates = [
      path.join(repoRoot, 'CHANGELOG.md'),
      path.join(process.cwd(), 'CHANGELOG.md'),
      path.join(__dirname, '../../CHANGELOG.md')
    ];
    for (const p of candidates) {
      if (fs.existsSync(p)) {
        return res.json({ content: fs.readFileSync(p, 'utf-8') });
      }
    }
    res.json({ content: null });
  } catch {
    res.json({ content: null });
  }
});

app.get('/api/system/mcp-docs', (_req, res) => {
  try {
    const candidates = [
      path.join(repoRoot, 'docs', 'MCP_TOOLS.md'),
      path.join(process.cwd(), 'docs', 'MCP_TOOLS.md'),
      path.join(__dirname, '../../docs/MCP_TOOLS.md')
    ];
    for (const p of candidates) {
      if (fs.existsSync(p)) {
        return res.json({ content: fs.readFileSync(p, 'utf-8') });
      }
    }
    res.json({ content: '# Documentação não encontrada\nNão foi possível localizar o arquivo MCP_TOOLS.md.' });
  } catch (err: any) {
    res.json({ content: `# Erro ao ler documentação\n${err.message}` });
  }
});

app.get('/api/system/check-path', (req, res) => {
  const targetPath = (req.query.path as string) || '';
  if (!isSafeLocalPath(targetPath)) {
    return res.status(400).json({ path: targetPath, exists: false, isDirectory: false, isFile: false, message: 'Caminho inválido ou remoto não permitido' });
  }
  res.json(configService.checkPath(targetPath));
});

app.get('/api/system/auto-detect', (_req, res) => {
  res.json(configService.autoDetectPaths());
});

// 2. Gestor de Ambiente
app.get('/api/env/admin', async (_req, res) => {
  res.json({ isAdmin: await windowsService.checkAdminPrivileges() });
});

app.get('/api/env/services', async (_req, res) => {
  res.json(await windowsService.getAllServicesStatus());
});

app.get('/api/env/processes', async (_req, res) => {
  res.json(await windowsService.getProcessesStatus());
});

app.get('/api/env/ports', async (_req, res) => {
  res.json(await windowsService.checkPorts());
});

app.post('/api/env/services/start', async (req, res) => {
  const { name } = req.body;
  if (!isValidIdentifier(name)) {
    return res.status(400).json({ error: 'Nome de serviço inválido.' });
  }
  res.json({ success: await windowsService.startService(name) });
});

app.post('/api/env/services/stop', async (req, res) => {
  const { name } = req.body;
  if (!isValidIdentifier(name)) {
    return res.status(400).json({ error: 'Nome de serviço inválido.' });
  }
  res.json({ success: await windowsService.stopService(name) });
});

app.post('/api/env/services/batch-start', async (req, res) => {
  const { names } = req.body;
  const validNames = (names || []).filter(isValidIdentifier);
  res.json(await windowsService.batchStartServices(validNames));
});

app.post('/api/env/services/batch-stop', async (req, res) => {
  const { names } = req.body;
  const validNames = (names || []).filter(isValidIdentifier);
  res.json(await windowsService.batchStopServices(validNames));
});

app.post('/api/env/processes/batch-kill', async (req, res) => {
  const { names } = req.body;
  const validNames = (names || []).filter(isValidIdentifier);
  res.json(await windowsService.batchKillProcesses(validNames));
});

app.post('/api/env/launch-ide', async (_req, res) => {
  res.json({ success: await windowsService.launchIntelliJ() });
});

app.post('/api/env/launch-server-debug', (_req, res) => {
  res.json({ success: windowsService.launchServerDebug() });
});

app.post('/api/env/reset', async (req, res) => {
  const options = req.body?.options || req.body?.mode || req.body || 'embedded';
  const result = await windowsService.resetEnvironment(
    options,
    (log: EnvironmentLog) => {
      broadcastWs('env:log-event', log);
    },
    (chunk: string) => {
      karafLogPersistenceService.append(chunk);
      broadcastWs('karaf:stdout', chunk);
    }
  );
  res.json(result);
});

// 2b. Orquestrador de Perfis de Automação
app.post('/api/profile/run', async (req, res) => {
  const profile: AutomationProfile = req.body?.profile;
  const result = await windowsService.executeProfile(
    profile,
    (log) => broadcastWs('env:log-event', log),
    (stepIndex, totalSteps, step) => broadcastWs('profile:step-progress', { stepIndex, totalSteps, step })
  );
  res.json(result);
});

app.post('/api/profile/stop', async (req, res) => {
  const profile: AutomationProfile = req.body?.profile;
  const result = await windowsService.stopProfile(profile, (log) => broadcastWs('env:log-event', log));
  res.json(result);
});

app.post('/api/profile/run-step', async (req, res) => {
  const step: AutomationStep = req.body?.step;
  const profileName: string | undefined = req.body?.profileName;
  const success = await windowsService.runProfileStep(step, profileName, (log) => broadcastWs('env:log-event', log));
  res.json({ success });
});

app.post('/api/profile/stop-step', async (req, res) => {
  const step: AutomationStep = req.body?.step;
  const success = await windowsService.stopProfileStep(step, (log) => broadcastWs('env:log-event', log));
  res.json({ success });
});

app.post('/api/profile/restart-step', async (req, res) => {
  const step: AutomationStep = req.body?.step;
  const profileName: string | undefined = req.body?.profileName;
  const success = await windowsService.restartProfileStep(step, profileName, (log) => broadcastWs('env:log-event', log));
  res.json({ success });
});

app.post('/api/profile/kill-port', async (req, res) => {
  const port = Number(req.body?.port);
  if (!Number.isInteger(port) || port <= 0 || port > 65535) {
    return res.status(400).json({ error: 'Porta inválida.' });
  }
  res.json({ success: await windowsService.killPortProcess(port) });
});

// 3. Karaf Deployer & Console Embutido
app.get('/api/karaf/status', async (req, res) => {
  const port = req.query.port ? Number(req.query.port) : undefined;
  const isRunning = await karafService.isKarafRunning(port);
  res.json({ isRunning });
});

app.get('/api/karaf/embedded/status', (_req, res) => {
  res.json({ isRunning: karafService.isEmbeddedRunning() });
});

app.post('/api/karaf/embedded/start', (_req, res) => {
  const started = karafService.startEmbeddedKarafDebug((chunk) => {
    karafLogPersistenceService.append(chunk);
    broadcastWs('karaf:stdout', chunk);
  });
  res.json({ success: started });
});

app.get('/api/karaf/embedded/persisted-logs', (req, res) => {
  const maxChars = req.query.maxChars ? Number(req.query.maxChars) : undefined;
  res.json({ output: karafLogPersistenceService.read(maxChars) });
});

app.post('/api/karaf/embedded/persisted-logs/clear', (_req, res) => {
  karafLogPersistenceService.clear();
  res.json({ success: true });
});

app.post('/api/karaf/embedded/stop', async (_req, res) => {
  res.json({ success: await karafService.stopEmbeddedKaraf() });
});

app.post('/api/karaf/embedded/input', (req, res) => {
  const { input } = req.body;
  res.json({ success: karafService.sendEmbeddedInput(input || '') });
});

app.post('/api/karaf/deploy', async (req, res) => {
  const request: KarafDeployRequest = req.body;
  const result = await karafService.deploy(request, (chunk) => {
    broadcastWs('karaf:log-chunk', chunk);
  });
  broadcastWs('karaf:deploy-result', result);
  res.json(result);
});

app.post('/api/karaf/abort-diagnostic', (_req, res) => {
  karafService.abortCurrentCommand();
  res.json({ success: true });
});

app.post('/api/karaf/exec', async (req, res) => {
  const { command } = req.body;
  if (!isSafeKarafCommand(command)) {
    return res.status(400).json({ error: 'Comando contém caracteres não permitidos ou formato inválido.' });
  }
  const result = await karafService.executeKarafCommand(command, (chunk) => {
    broadcastWs('karaf:log-chunk', chunk);
  });
  res.json(result);
});

app.post('/api/karaf/build-and-deploy', async (req, res) => {
  const { request, projectPath, skipTests } = req.body as {
    request: KarafDeployRequest;
    projectPath: string;
    skipTests?: boolean;
  };
  if (!isSafeLocalPath(projectPath)) {
    return res.status(400).json({ success: false, error: 'Caminho de projeto inválido.' });
  }
  const result = await karafService.buildAndDeployMaven(request, projectPath, skipTests !== false, (chunk) => {
    broadcastWs('karaf:log-chunk', chunk);
  });
  broadcastWs('karaf:deploy-result', result);
  res.json(result);
});

app.get('/api/karaf/deploy-history', (_req, res) => {
  res.json(karafService.getDeployHistory());
});

app.post('/api/karaf/run-maven-build', async (req, res) => {
  const { projectPath, skipTests } = req.body as { projectPath: string; skipTests?: boolean };
  if (!isSafeLocalPath(projectPath)) {
    return res.status(400).json({ code: 1, stdout: '', stderr: 'Caminho de projeto inválido.' });
  }
  const result = await karafService.runMavenBuild(projectPath, skipTests !== false, (chunk) => {
    broadcastWs('karaf:log-chunk', chunk);
  });
  if (result.code !== 0) {
    broadcastWs('karaf:build-result', result);
  }
  res.json(result);
});

app.post('/api/deploy/run-profile', async (req, res) => {
  const profile: DeployProfile = req.body;
  const result = await deployService.executeProfile(
    profile,
    (chunk) => {
      broadcastWs('deploy:log-chunk', chunk);
    },
    (progress) => {
      broadcastWs('deploy:step-progress', progress);
    }
  );
  res.json(result);
});

app.post('/api/deploy/run-step', async (req, res) => {
  const { step, profileName } = req.body;
  const result = await deployService.executeSingleStep(step, (chunk) => {
    broadcastWs('deploy:log-chunk', chunk);
  }, profileName);
  res.json(result);
});

app.post('/api/deploy/abort', async (_req, res) => {
  deployService.abortCurrentExecution();
  res.json({ success: true });
});

app.get('/api/deploy/history', async (_req, res) => {
  res.json(deployService.getHistory());
});

app.delete('/api/deploy/history', async (_req, res) => {
  deployService.clearHistory();
  res.json({ success: true });
});

app.get('/api/karaf/parse-pom', (req, res) => {
  const projectPath = (req.query.path as string) || '';
  if (!isSafeLocalPath(projectPath)) {
    return res.status(400).json(null);
  }
  res.json(karafService.parseProjectPomOrBat(projectPath));
});

// 4. Git & Azure DevOps
app.get('/api/git/projects', async (_req, res) => {
  res.json(await gitAzureService.listProjects());
});

app.get('/api/git/project', async (req, res) => {
  const projectPath = (req.query.path as string) || '';
  if (!isSafeLocalPath(projectPath)) {
    return res.status(400).json(null);
  }
  res.json(await gitAzureService.getProjectInfo(projectPath));
});

app.get('/api/git/pr-url', async (req, res) => {
  const projectPath = (req.query.path as string) || '';
  if (!isSafeLocalPath(projectPath)) {
    return res.status(400).json({ url: null });
  }
  const targetBranch = req.query.targetBranch as string | undefined;
  res.json({ url: await gitAzureService.buildPrUrl(projectPath, targetBranch) });
});

app.post('/api/git/command', async (req, res) => {
  const { projectPath, command } = req.body;
  if (!isSafeLocalPath(projectPath)) {
    return res.status(400).json({ success: false, output: 'Caminho de projeto inválido.' });
  }
  res.json(await gitAzureService.executeGitCommand(projectPath, command));
});

// 5. Catálogo de Rotinas
app.get('/api/routines', (_req, res) => {
  res.json(routinesService.listRoutines());
});

app.get('/api/routines/karaf-status', async (_req, res) => {
  res.json(await routinesService.checkKarafWtaStatus());
});

app.post('/api/routines/requirements', async (req, res) => {
  res.json(await routinesService.getRoutineRequirements(req.body?.fullPath));
});

app.get('/api/routines/migrations', async (req, res) => {
  res.json(await routinesService.searchWtaMigrations(String(req.query.nome ?? ''), Number(req.query.page) || 0));
});

app.post('/api/routines/migrations/update', async (req, res) => {
  res.json(await routinesService.updateWtaMigrations(req.body?.nomes));
});

app.post('/api/routines/launch', async (req, res) => {
  const { fullPath, forceDirect } = req.body;
  if (!fullPath || typeof fullPath !== 'string' || !isSafeLocalPath(fullPath)) {
    return res.status(400).json({ success: false, error: 'Caminho inválido.' });
  }
  const result = await routinesService.launchRoutine(fullPath, Boolean(forceDirect));
  res.json(result);
});

app.post('/api/routines/launch-mapped', (req, res) => {
  const { id } = req.body;
  if (!id || typeof id !== 'string') {
    return res.status(400).json({ success: false, error: 'ID inválido.' });
  }
  res.json({ success: routinesService.launchMappedProgram(id) });
});

app.post('/api/routines/favorite', (req, res) => {
  const { id } = req.body;
  if (!id || typeof id !== 'string') {
    return res.status(400).json({ error: 'ID inválido.' });
  }
  res.json(configService.toggleFavoriteRoutine(id));
});

app.post('/api/routines/download-ccw', async (req, res) => {
  const downloadReq: RoutineDownloadRequest = req.body;
  if (!downloadReq || !downloadReq.routineCodeOrName) {
    return res.status(400).json({ success: false, error: 'Código ou nome de rotina obrigatório.' });
  }
  const result = await routinesService.downloadAndInstallRoutine(downloadReq);
  res.json(result);
});

app.get('/api/routines/azure/builds', async (req, res) => {
  const routine = typeof req.query.routine === 'string' ? req.query.routine : '';
  const top = Number(req.query.top) || undefined;
  res.json(await routinesService.listAzureRoutineBuilds(routine, top));
});

// Busca pela issue pai no Jira (versões citadas na issue e nas subtarefas), com a fonte Jira das Configurações
const jiraIssueVersionsService = new JiraIssueVersionsService(() => configService.getSettings());
app.get('/api/routines/jira/issue-versions', async (req, res) => {
  const issue = typeof req.query.issue === 'string' ? req.query.issue : '';
  res.json(await jiraIssueVersionsService.search(issue));
});

// Servidores de Terminal Server (RDP): abrir o mstsc só faz sentido quando o servidor roda no Windows do usuário
const terminalServerService = new TerminalServerService(configService);
app.get('/api/terminal-servers', (_req, res) => res.json(terminalServerService.getState()));
app.post('/api/terminal-servers/servers', (req, res) => res.json(terminalServerService.saveServer(req.body ?? {})));
app.delete('/api/terminal-servers/servers/:id', (req, res) => res.json(terminalServerService.deleteServer(req.params.id)));
app.post('/api/terminal-servers/servers/:id/connect', async (req, res) => res.json(await terminalServerService.connect(req.params.id)));
app.post('/api/terminal-servers/groups', (req, res) => res.json(terminalServerService.saveGroup(req.body ?? { name: '' })));
app.delete('/api/terminal-servers/groups/:id', (req, res) => res.json(terminalServerService.deleteGroup(req.params.id)));

app.post('/api/routines/azure/install', async (req, res) => {
  const { routineCodeOrName, version, backupExisting, buildId } = req.body || {};
  if (typeof routineCodeOrName !== 'string' || typeof version !== 'string') {
    return res.status(400).json({ success: false, error: 'Código da rotina e versão são obrigatórios.' });
  }
  res.json(
    await routinesService.installRoutineFromAzure(
      {
        routineCodeOrName,
        version,
        backupExisting: backupExisting !== false,
        buildId: Number.isInteger(buildId) ? buildId : undefined
      },
      (progress) => broadcastWs('routines:azure-install-progress', progress)
    )
  );
});

app.post('/api/routines/install-local', async (req, res) => {
  const { filePath, routineCodeOrName, targetModule, backupExisting } = req.body;
  if (!filePath || typeof filePath !== 'string' || !isSafeLocalPath(filePath)) {
    return res.status(400).json({ success: false, error: 'Caminho de arquivo inválido.' });
  }
  const result = await routinesService.installRoutineFromFile(filePath, routineCodeOrName, targetModule, backupExisting !== false);
  res.json(result);
});

app.get('/api/routines/ccw-catalog', async (req, res) => {
  const authCookie = (req.query.authCookie as string) || undefined;
  const result = await routinesService.getCcwCatalog(authCookie);
  res.json(result);
});

app.get('/api/routines/ccw-cycles', async (req, res) => {
  const authCookie = (req.query.authCookie as string) || undefined;
  const result = await routinesService.getCcwEvolutionCycles(authCookie);
  res.json(result);
});

app.get('/api/routines/ccw-download-url', (req, res) => {
  const routineName = (req.query.routineName as string) || '';
  const winthorVersion = (req.query.winthorVersion as string) || undefined;
  if (!routineName) {
    return res.status(400).json({ url: '' });
  }
  const url = routinesService.getCcwRoutineDownloadLink(routineName, winthorVersion);
  res.json({ url });
});

app.get('/api/routines/backups', async (req, res) => {
  const routine = (req.query.routine as string) || '';
  const moduleFolder = (req.query.moduleFolder as string) || undefined;
  if (!routine) {
    return res.status(400).json({ error: 'Parâmetro routine é obrigatório.' });
  }
  res.json(await routinesService.listRoutineBackups(routine, moduleFolder));
});

app.post('/api/routines/restore-backup', async (req, res) => {
  const { backupFilePath, targetRoutinePath } = req.body;
  if (!backupFilePath || typeof backupFilePath !== 'string' || !isSafeLocalPath(backupFilePath)) {
    return res.status(400).json({ success: false, message: 'Caminho de backup inválido.' });
  }
  if (!targetRoutinePath || typeof targetRoutinePath !== 'string' || !isSafeLocalPath(targetRoutinePath)) {
    return res.status(400).json({ success: false, message: 'Caminho de destino da rotina inválido.' });
  }
  const result = await routinesService.restoreRoutineBackup(backupFilePath, targetRoutinePath);
  res.json(result);
});

app.delete('/api/routines/backup', async (req, res) => {
  const backupFilePath = (req.body?.backupFilePath || req.query?.backupFilePath) as string;
  if (!backupFilePath || typeof backupFilePath !== 'string' || !isSafeLocalPath(backupFilePath)) {
    return res.status(400).json({ success: false, error: 'Caminho de backup inválido.' });
  }
  const result = await routinesService.deleteRoutineBackup(backupFilePath);
  res.json(result);
});

app.get('/api/routines/version-info', async (req, res) => {
  const filePath = (req.query.filePath as string) || '';
  if (!filePath || !isSafeLocalPath(filePath)) {
    return res.status(400).json({ error: 'Caminho de arquivo inválido.' });
  }
  const info = await routinesService.getExecutableVersion(filePath);
  res.json(info);
});

app.post('/api/routines/batch-download', async (req, res) => {
  const batchReq: BatchRoutineDownloadRequest = req.body;
  if (!batchReq || !batchReq.targetType) {
    return res.status(400).json({ success: false, error: 'Tipo de alvo (targetType) obrigatório.' });
  }
  const result = await routinesService.downloadRoutinesBatch(batchReq, (progress) => {
    broadcastWs('routines:batch-progress', progress);
  });
  res.json(result);
});

// 6. Documentação (RAG local)
app.post('/api/docs/reindex', async (_req, res) => {
  const result = await docsIndexService.reindex((progress: DocsIndexProgress) => {
    broadcastWs('docs:index-progress', progress);
  });
  res.json(result);
});

app.get('/api/docs/search', async (req, res) => {
  const query = (req.query.query as string) || '';
  const sourceLabel = req.query.sourceLabel as string | undefined;
  const topK = req.query.topK ? Number(req.query.topK) : undefined;
  if (!query.trim()) {
    return res.status(400).json({ error: 'Parâmetro query é obrigatório.' });
  }
  res.json(await docsIndexService.search(query, { sourceLabel, topK }));
});

app.get('/api/docs/status', (_req, res) => {
  res.json(docsIndexService.getStatus());
});

app.post('/api/docs/test-confluence-connection', async (req, res) => {
  try {
    const entries = await new ConfluenceSource(req.body).listEntries();
    res.json({ success: true, message: `Conectado com sucesso: ${entries.length} página(s) encontrada(s).` });
  } catch (err: any) {
    // 200 mesmo em falha: o corpo já carrega success:false + mensagem específica do Confluence.
    // Um status de erro HTTP faria o apiFetch do renderer descartar esse corpo (só vê "res.ok"
    // falso) e mostrar um genérico "HTTP 500" em vez da mensagem real — mesmo problema que
    // /api/db/test tem hoje, não repetir aqui.
    res.json({ success: false, message: err?.message || 'Falha ao conectar no Confluence.' });
  }
});

app.post('/api/docs/test-jira-connection', async (req, res) => {
  try {
    const entries = await new JiraSource(req.body).listEntries();
    res.json({ success: true, message: `Conectado com sucesso: ${entries.length} issue(s) encontrada(s).` });
  } catch (err: any) {
    res.json({ success: false, message: err?.message || 'Falha ao conectar no Jira.' });
  }
});

// --- IA & Provedores LLM (BYOK - Bring Your Own Key) ---
const handleTestLlmRoute = async (req: express.Request, res: express.Response) => {
  try {
    const result = await llmService.testConnection(req.body);
    res.json(result);
  } catch (err: any) {
    res.json({ success: false, message: err?.message || 'Falha ao testar conexão com LLM.' });
  }
};

// Mesmas restrições de shape aplicadas pela tool MCP equivalente (llm_chat / docs_ask_ai),
// para que a rota HTTP não aceite payloads/roles que a superfície MCP rejeitaria.
const llmChatRequestSchema = z.object({
  messages: z.array(
    z.object({
      role: z.enum(['system', 'user', 'assistant']),
      content: z.string()
    })
  ),
  providerId: z.string().optional(),
  temperature: z.number().min(0).max(2).optional(),
  maxTokens: z.number().int().min(1).max(32768).optional(),
  source: z.string().max(40).optional()
});

const llmAskDocsRequestSchema = z.object({
  query: z.string().min(1),
  topK: z.number().int().min(1).max(20).optional(),
  sourceLabel: z.string().optional()
});

const handleChatLlmRoute = async (req: express.Request, res: express.Response) => {
  try {
    const parsed = llmChatRequestSchema.safeParse(req.body?.request || req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: 'Payload inválido para chat com LLM.', details: parsed.error.issues });
    }
    const result = await llmService.chat(parsed.data);
    res.json(result);
  } catch (err: any) {
    res.status(500).json({ error: err?.message || 'Falha na resposta do LLM.' });
  }
};

const handleAskDocsRoute = async (req: express.Request, res: express.Response) => {
  try {
    const parsed = llmAskDocsRequestSchema.safeParse(req.body?.request || req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: 'Payload inválido para consulta com LLM.', details: parsed.error.issues });
    }
    const result = await llmService.askWithDocs(parsed.data);
    res.json(result);
  } catch (err: any) {
    res.status(500).json({ error: err?.message || 'Falha ao processar consulta com LLM.' });
  }
};

app.post('/api/llm/test-connection', handleTestLlmRoute);
app.post('/api/llm/chat', handleChatLlmRoute);
app.post('/api/llm/ask-with-docs', handleAskDocsRoute);

app.post('/api/docs/sync', async (req, res) => {
  const targetId = req.body?.targetId as string | undefined;
  const results = await docSyncService.syncToTarget(targetId, (progress: DocSyncProgress) => {
    broadcastWs('docs:sync-progress', progress);
  });
  res.json(results);
});

app.get('/api/docs/content', async (req, res) => {
  const content = await docsIndexService.readDocument(typeof req.query.path === 'string' ? req.query.path : '');
  if (content === null) return res.status(404).json({ content: null, error: 'Documento não encontrado ou acesso negado' });
  res.json({ content });
});

// Métricas locais de uso (issue #12): só contadores e durações
app.get('/api/usage/summary', (req, res) => {
  const pick = (value: unknown) => (typeof value === 'string' ? value : undefined);
  res.json(usageMetricsService.getSummary({ from: pick(req.query.from), to: pick(req.query.to) }));
});

app.get('/api/usage/days', (_req, res) => {
  res.json(usageMetricsService.getDays());
});

app.get('/api/usage/impact', (_req, res) => {
  res.json(usageMetricsService.getImpact());
});

app.get('/api/usage/ai', (req, res) => {
  const period = req.query.period;
  res.json(aiUsageService.getReport(period === '7d' || period === 'all' ? period : '30d'));
});

// Envio das métricas de uso: API do Portal e JSON compartilhado (issue #14)
app.get('/api/usage/report/status', (_req, res) => {
  res.json(usageReportService.getStatus());
});

app.get('/api/usage/report/export', (_req, res) => {
  try {
    res.json(usageReportService.getExport());
  } catch (err) {
    res.status(500).json({ error: err instanceof Error ? err.message : 'Não foi possível gerar o relatório.' });
  }
});

app.post('/api/usage/report/send', async (_req, res) => {
  res.json(await usageReportService.sendToPortal());
});

app.post('/api/usage/report/write-shared', (_req, res) => {
  res.json(usageReportService.writeSharedFile());
});

// Feedback e depoimentos (issue #16)
app.get('/api/feedback', (_req, res) => {
  res.json({ entries: feedbackService.list(), webhookName: feedbackService.getWebhookName() });
});

app.post('/api/feedback', async (req, res) => {
  try {
    res.json(await feedbackService.submit(req.body));
  } catch (err) {
    res.status(400).json({ error: err instanceof Error ? err.message : 'Não foi possível enviar o feedback.' });
  }
});

app.delete('/api/feedback/:id', (req, res) => {
  res.json({ success: feedbackService.remove(String(req.params.id)) });
});

app.post('/api/feedback/clear', (_req, res) => {
  feedbackService.clear();
  res.json({ success: true });
});

app.get('/api/feedback/should-ask', (_req, res) => {
  res.json({ shouldAsk: feedbackService.shouldAsk() });
});

app.post('/api/feedback/dismiss-prompt', (_req, res) => {
  feedbackService.dismissPrompt();
  res.json({ success: true });
});

app.post('/api/usage/clear', (_req, res) => {
  usageMetricsService.clear();
  aiUsageService.clear();
  res.json({ success: true });
});

// 7. Configurações
app.get('/api/settings', (_req, res) => {
  res.json(configService.sanitizeSecrets(configService.getSettings()));
});

app.post('/api/settings', (req, res) => {
  const candidate = req.body || {};

  // A preservação de senhas/tokens existentes (quando o cliente ecoa de volta o valor
  // sanitizado/vazio recebido de GET /api/settings) é responsabilidade do próprio
  // ConfigService.saveSettings — assim os três transportes (IPC/REST/MCP) se comportam
  // igual e um novo campo de segredo não precisa ser listado em 3 arquivos.

  const pathKeys: (keyof AppSettings)[] = ['appPath', 'karafPath', 'intellijPath', 'projectsPath', 'oracleTnsnamesPath'];
  for (const key of pathKeys) {
    if (candidate[key] && typeof candidate[key] === 'string') {
      if (!isSafeLocalPath(candidate[key])) {
        return res.status(400).json({ error: `Caminho inválido ou remoto não permitido para o campo ${key}.` });
      }
    }
  }
  if (Array.isArray(candidate.docFolders)) {
    for (const folder of candidate.docFolders) {
      if (!folder || typeof folder.path !== 'string' || !isSafeLocalPath(folder.path)) {
        return res.status(400).json({ error: 'Caminho inválido ou remoto não permitido em docFolders.' });
      }
    }
  }
  const saved = configService.saveSettings(candidate);
  docsIndexService
    .applySettingsToWatch(candidate, Boolean(saved.autoReindexOnChange))
    .catch((err) => console.error('[Docs] Falha ao observar as pastas de documentos:', err));
  res.json(configService.sanitizeSecrets(saved));
});

// 8. Banco de Dados (Oracle, MySQL, Postgres)
app.post('/api/db/tnsnames/parse', async (req, res) => {
  try {
    const { filePath } = req.body || {};
    res.json(await databaseService.parseTnsNames(filePath));
  } catch (err: any) {
    res.status(500).json({ success: false, entries: [], error: err?.message || 'Erro ao processar tnsnames.ora' });
  }
});

app.get('/api/db/oracle-client', (_req, res) => {
  res.json(databaseService.detectOracleClient());
});

app.get('/api/db/tnsnames', async (_req, res) => {
  try {
    res.json(await databaseService.parseTnsNames());
  } catch (err: any) {
    res.status(500).json({ success: false, entries: [], error: err?.message || 'Erro ao processar tnsnames.ora' });
  }
});

app.post('/api/db/test', async (req, res) => {
  try {
    const result = await databaseService.testConnection(req.body);
    res.json(result);
  } catch (err: any) {
    res.json({ success: false, message: err.message || 'Erro ao testar conexão' });
  }
});

app.post('/api/db/query', async (req, res) => {
  try {
    const { config, sql, maxRows, binds } = req.body;
    const result = await databaseService.executeQuery(config, sql, maxRows, binds);
    res.json(result);
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message || 'Erro ao executar consulta' });
  }
});

app.post('/api/db/table-details', async (req, res) => {
  try {
    const { config, tableName } = req.body;
    res.json(await databaseService.getTableDetails(config, tableName));
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message || 'Erro ao ler a tabela', name: '', objectType: 'TABLE', columns: [], constraints: [], indexes: [], triggers: [] });
  }
});

app.post('/api/db/schema-relations', async (req, res) => {
  try {
    res.json(await databaseService.getSchemaRelations(req.body.config));
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message || 'Erro ao ler as chaves do banco', keys: [], foreignKeys: [], rowEstimates: {} });
  }
});

app.post('/api/db/tables-with-column', async (req, res) => {
  try {
    const { config, column } = req.body;
    res.json(await databaseService.listTablesWithColumn(config, column));
  } catch (err: any) {
    res.status(500).json({ tables: [], error: err.message || 'Erro ao procurar a coluna' });
  }
});

app.post('/api/db/object-ddl', async (req, res) => {
  try {
    const { config, objectType, objectName } = req.body;
    res.json(await databaseService.getObjectDdl(config, objectType, objectName));
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message || 'Erro ao obter o DDL' });
  }
});

app.post('/api/db/objects', async (req, res) => {
  try {
    res.json({ objects: await databaseService.listObjects(req.body.config ?? req.body) });
  } catch (err: any) {
    res.json({ objects: [], error: err?.message || 'Falha ao listar os objetos do banco.' });
  }
});

// Sessões dedicadas do editor SQL (transação manual, commit/rollback, cancelamento)
const sessionRoute = (handler: (body: any) => Promise<unknown>) => async (req: express.Request, res: express.Response) => {
  try {
    res.json(await handler(req.body ?? {}));
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message || 'Erro na sessão do banco' });
  }
};
app.post('/api/db/session/open', sessionRoute(({ config, autoCommit }) => databaseService.openSession(config, autoCommit ?? true)));
app.post('/api/db/session/execute', sessionRoute(({ sessionId, sql, maxRows, binds }) => databaseService.executeInSession(sessionId, sql, maxRows, binds)));
app.post('/api/db/session/insert-rows', sessionRoute(({ sessionId, batch }) => databaseService.insertRowsInSession(sessionId, batch)));
app.post('/api/db/session/commit', sessionRoute(({ sessionId }) => databaseService.commitSession(sessionId)));
app.post('/api/db/session/rollback', sessionRoute(({ sessionId }) => databaseService.rollbackSession(sessionId)));
app.post('/api/db/session/autocommit', sessionRoute(({ sessionId, autoCommit }) => databaseService.setSessionAutoCommit(sessionId, autoCommit)));
app.post('/api/db/session/cancel', sessionRoute(({ sessionId }) => databaseService.cancelSession(sessionId)));
app.post('/api/db/session/close', sessionRoute(({ sessionId }) => databaseService.closeSession(sessionId).then(() => ({ success: true }))));

app.post('/api/db/tables', async (req, res) => {
  try {
    const result = await databaseService.listTables(req.body);
    res.json(result);
  } catch (err: any) {
    res.status(500).json({ tables: [], error: err?.message || 'Erro ao listar tabelas' });
  }
});

app.post('/api/db/columns', async (req, res) => {
  try {
    const { config, tableName } = req.body;
    const result = await databaseService.getTableColumns(config, tableName);
    res.json(result);
  } catch (err: any) {
    res.status(500).json({ columns: [], error: err?.message || 'Erro ao obter colunas' });
  }
});

app.post('/api/db/row/insert', async (req, res) => {
  try {
    const { config, tableName, values, sessionId } = req.body;
    const result = await databaseService.insertRow(config, tableName, values, sessionId);
    res.json(result);
  } catch (err: any) {
    res.status(500).json({ success: false, columns: [], rows: [], rowCount: 0, executionTimeMs: 0, isQuery: false, error: err.message || 'Erro ao inserir linha' });
  }
});

app.post('/api/db/row/update', async (req, res) => {
  try {
    const { config, tableName, changes, where, sessionId } = req.body;
    const result = await databaseService.updateRow(config, tableName, changes, where, sessionId);
    res.json(result);
  } catch (err: any) {
    res.status(500).json({ success: false, columns: [], rows: [], rowCount: 0, executionTimeMs: 0, isQuery: false, error: err.message || 'Erro ao atualizar linha' });
  }
});

app.post('/api/db/row/delete', async (req, res) => {
  try {
    const { config, tableName, where, sessionId } = req.body;
    const result = await databaseService.deleteRow(config, tableName, where, sessionId);
    res.json(result);
  } catch (err: any) {
    res.status(500).json({ success: false, columns: [], rows: [], rowCount: 0, executionTimeMs: 0, isQuery: false, error: err.message || 'Erro ao excluir linha' });
  }
});

app.post('/api/db/oracle-active-sessions', async (req, res) => {
  try {
    const { config, filter } = req.body;
    const result = await databaseService.getOracleActiveSessions(config, filter);
    res.json(result);
  } catch (err: any) {
    res.status(500).json({ success: false, sessions: [], executionTimeMs: 0, error: err.message || 'Erro ao consultar sessões ativas no Oracle' });
  }
});

app.post('/api/db/oracle-recent-statements', async (req, res) => {
  try {
    const { config, filter } = req.body;
    const result = await databaseService.getOracleRecentStatements(config, filter);
    res.json(result);
  } catch (err: any) {
    res.status(500).json({ success: false, statements: [], executionTimeMs: 0, error: err.message || 'Erro ao consultar SQL recente no Oracle' });
  }
});

app.post('/api/db/oracle-statement-binds', async (req, res) => {
  try {
    const { config, sqlId, sqlText } = req.body;
    const result = await databaseService.getOracleStatementBinds(config, sqlId, sqlText);
    res.json(result);
  } catch (err: any) {
    res.status(500).json({ success: false, sqlId: req.body?.sqlId || '', binds: [], executionTimeMs: 0, error: err.message || 'Erro ao consultar parâmetros de bind no Oracle' });
  }
});

app.post('/api/db/oracle-capture/start', (req, res) => {
  try {
    const { config, options } = req.body;
    res.json(oracleTracerCaptureService.startCapture(config, options));
  } catch (err: any) {
    res.json({
      isCapturing: false,
      startedAt: null,
      intervalMs: 0,
      pollCount: 0,
      lastPolledAt: null,
      lastError: err?.message || 'Falha ao iniciar a captura.',
      statements: [],
      sessionEvents: []
    });
  }
});

app.post('/api/db/oracle-capture/stop', (req, res) => {
  const { connectionId } = req.body;
  res.json(oracleTracerCaptureService.stopCapture(connectionId));
});

app.post('/api/db/oracle-capture/clear', (req, res) => {
  const { connectionId } = req.body;
  res.json(oracleTracerCaptureService.clearCapture(connectionId));
});

app.post('/api/db/oracle-capture/state', (req, res) => {
  const { connectionId } = req.body;
  res.json(oracleTracerCaptureService.getCaptureState(connectionId));
});

app.post('/api/db/backup', async (req, res) => {
  try {
    const { config, destinationFolder, oracleDirectory, compress, useCustomCommand, customCommand } = req.body;
    const result = await backupSchedulerService.runManualBackup(config, destinationFolder, {
      oracleDirectory,
      compress,
      useCustomCommand,
      customCommand
    });
    res.json(result);
  } catch (err: any) {
    res.status(500).json({ success: false, message: err.message || 'Erro ao executar backup' });
  }
});

app.post('/api/db/backups', async (req, res) => {
  // `strict` é da tela: com ele, pasta inacessível é erro com mensagem. Sem ele, o contrato segue o de sempre (lista vazia).
  const { destinationFolder, strict } = req.body || {};
  try {
    res.json(strict ? await backupService.listBackupsOrFail(destinationFolder) : await backupService.listBackups(destinationFolder));
  } catch (err: any) {
    res.status(500).json(strict ? { error: err?.message || 'Não foi possível ler a pasta.' } : []);
  }
});

app.post('/api/db/backup-config', async (req, res) => {
  try {
    const config = req.body;
    const invalid = validateBackupConfig(config);
    if (invalid) return res.json({ success: false, message: invalid });

    configService.saveSettings({ backupConfigs: mergeBackupConfig(configService.getSettings().backupConfigs || [], config) });
    backupSchedulerService.rescheduleAll();

    res.json({ success: true, message: 'Agendamento salvo com sucesso.' });
  } catch (err: any) {
    res.status(500).json({ success: false, message: err.message || 'Erro ao salvar agendamento' });
  }
});

app.post('/api/db/restore', async (req, res) => {
  try {
    const { config, filePath } = req.body;
    const result = await backupSchedulerService.runManualRestore(config, filePath);
    res.json(result);
  } catch (err: any) {
    res.status(500).json({ success: false, message: err.message || 'Erro ao restaurar backup' });
  }
});

app.post('/api/db/backup-history', async (req, res) => {
  try {
    const { connectionId } = req.body || {};
    res.json(backupSchedulerService.getHistory(connectionId));
  } catch {
    res.status(500).json([]);
  }
});

app.post('/api/db/restore-drill', async (req, res) => {
  try {
    const { scratchConnection, filePath, sourceConnectionId } = req.body;
    const source = sourceConnectionId
      ? (configService.getSettings().databaseConnections || []).find((c) => c.id === sourceConnectionId)
      : undefined;
    const result = await backupSchedulerService.runRestoreDrill(scratchConnection, filePath, 'manual', source);
    res.json(result);
  } catch (err: any) {
    // 200 com success:false: status de erro faria o apiFetch do renderer descartar o corpo
    // e mostrar um "HTTP 500" genérico em vez da mensagem real.
    res.json({ success: false, message: err.message || 'Erro ao testar restauração' });
  }
});

app.post('/api/backup/test-webhook', async (req, res) => {
  try {
    const webhook = req.body;
    const result = await backupSchedulerService.testWebhook(webhook);
    res.json(result);
  } catch (err: any) {
    res.json({ success: false, message: err.message || 'Falha ao testar webhook' });
  }
});

// 9. Gerenciador de Containers (Docker / Podman / WSL)
app.get(['/api/wsl/environments', '/api/config/environments'], (_req, res) => {
  try {
    res.json(wslService.loadContainerManagerConfig());
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

app.put(['/api/wsl/environments', '/api/config/environments'], (req, res) => {
  const env = req.body;
  if (!env || !env.name) {
    return res.status(400).json({ success: false, error: 'Dados de ambiente inválidos.' });
  }
  try {
    res.json({ success: wslService.saveContainerManagerEnvironment(env) });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message });
  }
});

app.delete(['/api/wsl/environments/:id', '/api/config/environments/:id'], (req, res) => {
  try {
    res.json({ success: wslService.deleteContainerManagerEnvironment(req.params.id) });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message });
  }
});

app.get('/api/wsl/distros', async (_req, res) => {
  const status = await dockerService.checkDockerStatus();
  res.json(status.availableDistros || []);
});

app.post('/api/wsl/start-docker-daemon', async (req, res) => {
  const { distro } = req.body || {};
  const result = await wslService.startDockerDaemon(distro);
  res.json(result);
});

app.post('/api/wsl/distros/:name/terminate', async (req, res) => {
  const success = await wslService.terminateDistro(req.params.name);
  res.json({ success });
});

app.post('/api/wsl/distros/:name/terminal', async (req, res) => {
  const success = await wslService.openWslTerminal(req.params.name);
  res.json({ success });
});

app.get('/api/wsl/distros/:name/ip', async (req, res) => {
  const ip = await wslService.getDistroIp(req.params.name);
  res.json({ ip });
});

app.get('/api/wsl/dumps', async (req, res) => {
  try {
    const distro = req.query.distro as string | undefined;
    const dumps = await wslService.listDmpFiles(distro);
    res.json(dumps);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/wsl/open-dumps', async (req, res) => {
  try {
    const { distro } = req.body || {};
    const result = await wslService.openDumpsFolder(distro);
    res.json(result);
  } catch (err: any) {
    res.status(500).json({ success: false, path: '', error: err.message });
  }
});

app.post('/api/wsl/md5', (req, res) => {
  try {
    const { text } = req.body || {};
    const result = wslService.generateMd5(text || '');
    res.json(result);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/wsl/wsh-prerequisites', async (req, res) => {
  try {
    const distro = req.query.distro as string | undefined;
    const result = await wslService.checkWshPrerequisites(distro);
    res.json(result);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/wsl/open-opt', async (req, res) => {
  try {
    const { distro } = req.body || {};
    const result = await wslService.openWslOptFolder(distro);
    res.json(result);
  } catch (err: any) {
    res.status(500).json({ success: false, path: '', error: err.message });
  }
});

// --- Backups da distro & INFR-Docker Setup ---
app.get('/api/wsl/snapshots', async (req, res) => {
  try {
    const dir = req.query.dir as string | undefined;
    const snapshots = await wslService.listSnapshots(dir);
    res.json(snapshots);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/wsl/snapshots-dir', (_req, res) => {
  res.json({ dir: wslService.getSnapshotsDir() });
});

app.put('/api/wsl/snapshots-dir', (req, res) => {
  const { dir } = req.body || {};
  if (!dir) return res.status(400).json({ error: 'dir obrigatório' });
  try {
    res.json({ success: wslService.setSnapshotsDir(dir), dir });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message });
  }
});

app.post('/api/wsl/import', async (req, res) => {
  try {
    const { distroName, installDir, tarPath } = req.body || {};
    if (!distroName || !installDir || !tarPath) {
      return res.status(400).json({ success: false, error: 'distroName, installDir e tarPath são obrigatórios' });
    }
    const result = await wslService.importSnapshot(distroName, installDir, tarPath);
    res.json(result);
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message });
  }
});

app.post('/api/wsl/export', async (req, res) => {
  try {
    const { distroName, outputPath } = req.body || {};
    if (!distroName || !outputPath) {
      return res.status(400).json({ success: false, error: 'distroName e outputPath são obrigatórios' });
    }
    const result = await wslService.exportSnapshot(distroName, outputPath);
    res.json(result);
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message });
  }
});

app.delete('/api/wsl/distros/:name', async (req, res) => {
  try {
    const { name } = req.params;
    if (!name) return res.status(400).json({ success: false, error: 'name é obrigatório' });
    const result = await wslService.unregisterDistro(name);
    res.json(result);
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message });
  }
});

app.get('/api/infr/scripts', async (req, res) => {
  try {
    const customPath = req.query.path as string | undefined;
    const scripts = await wslService.checkInfrDockerScripts(customPath);
    res.json(scripts);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/infr/run-script', async (req, res) => {
  try {
    const { scriptType, options } = req.body || {};
    if (!scriptType) return res.status(400).json({ success: false, output: 'scriptType é obrigatório' });
    const result = await wslService.runInfrSetupScript(scriptType, options || {});
    res.json(result);
  } catch (err: any) {
    res.status(500).json({ success: false, output: err.message });
  }
});

// Nova versão do WinThor a partir de outro ambiente (Assistente do ambiente → Nova versão)
wslService.setProjectsRootProvider(() => configService.getSettings().projectsPath);
const infrVersionService = new InfrVersionService(wslService, routine801Service);
const infrEnvCheckService = new InfrEnvCheckService(wslService);
const infrDiagnosticService = new InfrDiagnosticService(wslService, infrEnvCheckService, { hubVersion: () => appVersion, dataDir: getAppDataDir });
const infrOriginCheckService = new InfrOriginCheckService(wslService, routine801Service);
const infrFirstStepsService = new InfrFirstStepsService(wslService, routine801Service);
const infrFirstStepsActions = new InfrFirstStepsActions(wslService);
const infrActiveEnvService = new InfrActiveEnvService(infrVersionService, configService);
const startCapture = InfrStartCapture.withDefaults(getAppDataDir);
const infrStartEnvService = InfrStartEnvService.withDefaults(
  (distro) => infrVersionService.listEnvironments(distro),
  async (url) => {
    const r = await routine801Service.testWtaLogin(url);
    return { ok: r.ok, needsCredentials: r.needsCredentials, error: r.error };
  },
  (distro, env) => startCapture.begin(distro, env)
);

// Sobe o ambiente esperando cada parte ficar pronta (banco saudável, API do WTA, login, WSH estável)
app.post('/api/infr/start-environment', async (req, res) => {
  try {
    res.json(await infrStartEnvService.start(req.body || {}, (step) => broadcastWs('docker:sequence-progress', step)));
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message, started: [], notes: [] });
  }
});

// Ambiente ativo: qual ambiente (wta-<nome>) o Hub usa
app.get('/api/infr/active-env', async (req, res) => {
  try {
    res.json(await infrActiveEnvService.list(req.query.distro as string | undefined));
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message, environments: [] });
  }
});

app.post('/api/infr/active-env', async (req, res) => {
  try {
    res.json(await infrActiveEnvService.apply(req.body || {}));
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message, changes: [] });
  }
});

app.delete('/api/infr/active-env', (_req, res) => {
  res.json(infrActiveEnvService.clear());
});

// Primeiros passos: do computador sem nada ao ambiente WinThor no Docker
app.post('/api/infr/first-steps', async (req, res) => {
  try {
    res.json(await infrFirstStepsService.check(req.body || {}));
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message, steps: [] });
  }
});

app.post('/api/infr/first-steps/action', async (req, res) => {
  try {
    res.json(await infrFirstStepsActions.run(req.body || {}));
  } catch (err: any) {
    res.status(500).json({ success: false, output: err.message });
  }
});

app.post('/api/infr/origin-check', async (req, res) => {
  try {
    res.json(await infrOriginCheckService.check(req.body || {}));
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message, items: [] });
  }
});

app.post('/api/infr/env-check', async (req, res) => {
  try {
    const { distro, name } = req.body || {};
    res.json(await infrEnvCheckService.check(distro, String(name || '')));
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message, containers: [] });
  }
});

app.post('/api/infr/diagnostic', async (req, res) => {
  try {
    const { distro, name, infrPath, version, notes, forAi } = req.body || {};
    res.json(
      await infrDiagnosticService.build({
        forAi: forAi === true,
        distro: typeof distro === 'string' ? distro : undefined,
        name: String(name || ''),
        infrPath: typeof infrPath === 'string' ? infrPath : undefined,
        version: typeof version === 'string' ? version : undefined,
        notes: typeof notes === 'string' ? notes : undefined
      })
    );
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message });
  }
});

app.post('/api/infr/env-check/terminal', async (req, res) => {
  try {
    const { distro, name, id, wtaPort } = req.body || {};
    res.json(await infrEnvCheckService.openCheckTerminal(distro, String(name || ''), id, typeof wtaPort === 'number' ? wtaPort : undefined));
  } catch (err: any) {
    res.status(500).json({ success: false, output: err.message });
  }
});

app.post('/api/infr/env-check/fix', async (req, res) => {
  try {
    const { distro, name, role, action } = req.body || {};
    res.json(await infrEnvCheckService.fixContainer(distro, String(name || ''), role, action));
  } catch (err: any) {
    res.status(500).json({ success: false, output: err.message });
  }
});

app.get('/api/infr/version/environments', async (req, res) => {
  try {
    res.json(await infrVersionService.listEnvironments(req.query.distro as string | undefined));
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message, environments: [], oracles: [], wshJars: [] });
  }
});

// Configuração do WTA/WSH de origem; as senhas não voltam (só se existem)
app.get('/api/infr/version/env-template', async (req, res) => {
  try {
    res.json(await infrVersionService.envTemplate(req.query.distro as string | undefined, String(req.query.from || '')));
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message, wta: [], wsh: [] });
  }
});

app.post('/api/infr/version/env-save', async (req, res) => {
  try {
    res.json(await infrVersionService.saveEnvFiles(req.body || {}));
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message });
  }
});

app.post('/api/infr/version/preview', async (req, res) => {
  try {
    res.json(await infrVersionService.preview(req.body || {}));
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message });
  }
});

app.post('/api/infr/version/save', async (req, res) => {
  try {
    res.json(infrVersionService.saveManifest(req.body || {}));
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message });
  }
});

app.post(['/api/wsl/target-distro', '/api/docker/target-distro'], async (req, res) => {
  const { distro } = req.body || {};
  dockerService.setTargetWslDistro(distro || null);
  const status = await dockerService.checkDockerStatus();
  res.json(status);
});

app.post('/api/docker/start-sequence', async (req, res) => {
  const { containers } = req.body || {};
  if (!Array.isArray(containers)) {
    return res.status(400).json({ success: false, error: 'containers deve ser um array' });
  }
  const result = await dockerService.startContainerSequence(containers, (step) => {
    broadcastWs('docker:sequence-progress', step);
  });
  res.json(result);
});

app.post('/api/docker/stop-sequence', async (req, res) => {
  const { containers } = req.body || {};
  if (!Array.isArray(containers)) {
    return res.status(400).json({ success: false, error: 'containers deve ser um array' });
  }
  const result = await dockerService.stopContainerSequence(containers, (step) => {
    broadcastWs('docker:stop-sequence-progress', step);
  });
  res.json(result);
});

app.get('/api/docker/status', async (_req, res) => {
  const status = await dockerService.checkDockerStatus();
  res.json(status);
});

app.get('/api/docker/containers', async (_req, res) => {
  const containers = await dockerService.listContainers();
  res.json(containers);
});

app.get('/api/docker/stats', async (_req, res) => {
  const stats = await dockerService.getContainerStats();
  res.json(stats);
});

app.post('/api/docker/containers/:id/start', async (req, res) => {
  try {
    const success = await dockerService.startContainer(req.params.id);
    res.json({ success });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message });
  }
});

app.post('/api/docker/containers/:id/stop', async (req, res) => {
  try {
    const success = await dockerService.stopContainer(req.params.id);
    res.json({ success });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message });
  }
});

app.post('/api/docker/containers/:id/restart', async (req, res) => {
  try {
    const success = await dockerService.restartContainer(req.params.id);
    res.json({ success });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// Console no navegador: o servidor não tem login, então só comandos de leitura do catálogo, por id (ADR 0005).
app.post('/api/docker/containers/:id/exec', async (req, res) => {
  const resolved = resolveReadOnlyExec(req.params.id, req.body?.suggestionId);
  if ('error' in resolved) {
    res.status(400).json({ success: false, output: '', exitCode: null, truncated: false, timedOut: false, cancelled: false, error: resolved.error });
    return;
  }
  const result = await dockerService.execRunner.run(`http-${Date.now()}-${Math.random().toString(36).slice(2)}`, resolved.req);
  res.json(resolved.mask ? { ...result, output: maskDiagnostic(result.output) } : result);
});

app.get('/api/docker/containers/:id/logs', async (req, res) => {
  try {
    const lines = req.query.lines ? Number(req.query.lines) : 200;
    const since = typeof req.query.since === 'string' ? req.query.since : undefined;
    const logs = await dockerService.getContainerLogs(req.params.id, lines, since);
    res.json({ logs });
  } catch (err: any) {
    res.status(500).json({ logs: `Erro: ${err.message}` });
  }
});

app.post('/api/docker/containers/:id/terminal', async (req, res) => {
  try {
    const shellName = req.body?.shell || 'bash';
    const success = await dockerService.openContainerTerminal(req.params.id, shellName);
    res.json({ success });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message });
  }
});

app.get('/api/docker/containers/:id/inspect', async (req, res) => {
  try {
    const details = await dockerService.inspectContainer(req.params.id);
    if (!details) {
      return res.status(404).json({ error: 'Container não encontrado' });
    }
    res.json(details);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/docker/containers/:id/pause', async (req, res) => {
  try {
    const success = await dockerService.pauseContainer(req.params.id);
    res.json({ success });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message });
  }
});

app.post('/api/docker/containers/:id/unpause', async (req, res) => {
  try {
    const success = await dockerService.unpauseContainer(req.params.id);
    res.json({ success });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message });
  }
});

app.post('/api/docker/containers/prune', async (_req, res) => {
  try {
    const result = await dockerService.pruneContainers();
    res.json(result);
  } catch (err: any) {
    res.status(500).json({ success: false, output: err.message });
  }
});

app.delete('/api/docker/containers/:id', async (req, res) => {
  try {
    const success = await dockerService.removeContainer(req.params.id);
    res.json({ success });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// Ferramentas de Manutenção Oracle (INFR-Docker)
app.post('/api/docker/oracle-health', async (req, res) => {
  try {
    const { containerName, schema, fix, user, password } = req.body || {};
    const result = await dockerService.execOracleHealth(containerName, schema, fix, user, password);
    res.json(result);
  } catch (err: any) {
    res.status(500).json({ success: false, output: '', error: err.message });
  }
});

app.post('/api/docker/oracle-sqlplus', async (req, res) => {
  try {
    const { containerName, user, password } = req.body || {};
    const success = await dockerService.openOracleSqlPlus(containerName, user, password);
    res.json({ success });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message });
  }
});

app.post('/api/docker/oracle-datapump', async (req, res) => {
  try {
    const result = await dockerService.execOracleDataPump(req.body);
    res.json(result);
  } catch (err: any) {
    res.status(500).json({ success: false, output: '', error: err.message });
  }
});

app.post('/api/docker/wta-karaf-client', async (req, res) => {
  try {
    const { containerName } = req.body || {};
    if (!containerName) {
      return res.status(400).json({ success: false, error: 'containerName é obrigatório' });
    }
    const success = await dockerService.openWtaKarafClient(containerName);
    res.json({ success });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message });
  }
});

app.post('/api/docker/compose-up', async (req, res) => {
  try {
    const { composeFilePath, profile, detach, build } = req.body || {};
    const result = await dockerService.composeUp(composeFilePath, { profile, detach, build }, (chunk) => {
      broadcastWs('docker:compose-log-chunk', chunk);
    });
    res.json(result);
  } catch (err: any) {
    res.status(500).json({ code: 1, stdout: '', stderr: err.message || 'Erro ao subir compose' });
  }
});

app.post('/api/docker/compose-down', async (req, res) => {
  try {
    const { composeFilePath, profile, volumes } = req.body || {};
    const result = await dockerService.composeDown(composeFilePath, { profile, volumes }, (chunk) => {
      broadcastWs('docker:compose-log-chunk', chunk);
    });
    res.json(result);
  } catch (err: any) {
    res.status(500).json({ code: 1, stdout: '', stderr: err.message || 'Erro ao derrubar compose' });
  }
});

app.post('/api/docker/compose-restart', async (req, res) => {
  try {
    const { composeFilePath, profile } = req.body || {};
    const result = await dockerService.composeRestart(composeFilePath, { profile }, (chunk) => {
      broadcastWs('docker:compose-log-chunk', chunk);
    });
    res.json(result);
  } catch (err: any) {
    res.status(500).json({ code: 1, stdout: '', stderr: err.message || 'Erro ao reiniciar compose' });
  }
});

app.post('/api/docker/compose-logs', async (req, res) => {
  try {
    const { composeFilePath, profile, lines } = req.body || {};
    const logs = await dockerService.getComposeLogs(composeFilePath, { profile, lines });
    res.json({ logs });
  } catch (err: any) {
    res.status(500).json({ logs: `Erro: ${err.message}` });
  }
});

app.post('/api/docker/compose-status', async (req, res) => {
  try {
    const { composeFilePath, profile } = req.body || {};
    res.json(await dockerService.composeStatus(composeFilePath, profile));
  } catch {
    res.status(500).json([]);
  }
});

// 10. Informações de Rede e IPs (Local e WSL)
app.get('/api/network/ips', async (_req, res) => {
  const ips = await networkService.getNetworkIps();
  res.json(ips);
});

app.post('/api/network/health', async (req, res) => {
  const { url, timeoutMs } = req.body;
  const result = await networkService.checkHttpHealth(url, timeoutMs);
  res.json(result);
});

app.post('/api/network/probe', async (req, res) => {
  res.json(await networkService.probeHttpEndpoint(req.body || {}));
});

// 11. Métricas do Sistema
app.get('/api/system/metrics', async (_req, res) => {
  const metrics = await networkService.getSystemMetrics();
  res.json(metrics);
});

// Clima da tela de início (Open-Meteo): só o nome da cidade sai da máquina
const weatherService = new WeatherService();
app.get('/api/system/weather', async (req, res) => {
  res.json(await weatherService.getWeather(String(req.query.city ?? '')));
});

// Jira da tela de início, com a credencial da fonte Jira da Documentação
const jiraTodayService = new JiraTodayService(() => configService.getSettings());
app.get('/api/system/jira-today', async (req, res) => {
  res.json(await jiraTodayService.getToday(req.query.force === '1'));
});

// 12. Bundles Karaf
app.post('/api/karaf/bundles', (req, res) =>
  karafService.listBundlesOrThrow(req.body).then((b) => res.json(b), (e: Error) => res.status(502).json({ error: e.message }))
);

app.post('/api/karaf/bundles/manage', async (req, res) => {
  const { action, bundleId, credentials } = req.body;
  const result = await karafService.manageBundle(action, bundleId, credentials);
  res.json(result);
});

app.post('/api/karaf/bundles/manage-batch', async (req, res) => {
  const { action, bundleIds, credentials } = req.body;
  const result = await karafService.manageBundlesBatch(action, bundleIds, credentials);
  res.json(result);
});

app.post('/api/karaf/log', async (req, res) => {
  const { lines, credentials } = req.body || {};
  const result = await karafService.getKarafLog(lines, credentials);
  res.json(result);
});

app.post('/api/karaf/bundles/details', async (req, res) => {
  const { bundleId, credentials } = req.body;
  const result = await karafService.getBundleDetails(bundleId, credentials);
  res.json(result);
});

app.post('/api/karaf/bundles/check-deps', async (req, res) => {
  const { bundleId, credentials } = req.body;
  const result = await karafService.checkBundleDependencies(bundleId, credentials);
  res.json(result);
});

app.post('/api/karaf/bundles/check-install-deps', async (req, res) => {
  const { target, credentials } = req.body;
  const result = await karafService.checkInstallDependencies(target, credentials);
  res.json(result);
});

app.post('/api/karaf/bundles/install', async (req, res) => {
  const result = await karafService.installBundle(req.body);
  res.json(result);
});

app.post('/api/karaf/bundles/uninstall', async (req, res) => {
  const { bundleId, credentials } = req.body;
  const result = await karafService.uninstallBundle(bundleId, credentials);
  res.json(result);
});

app.post('/api/karaf/bundles/reinstall', async (req, res) => {
  const result = await karafService.reinstallBundle(req.body);
  res.json(result);
});

app.post('/api/karaf/bundles/update-version', async (req, res) => {
  const result = await karafService.updateBundleVersion(req.body);
  res.json(result);
});

// Features Karaf & Repositórios Maven
app.post('/api/karaf/features', async (req, res) => {
  const features = await karafService.listInstalledFeatures(req.body);
  res.json(features);
});

app.post('/api/karaf/features-all', async (req, res) => {
  const { installedOnly, credentials } = req.body || {};
  const features = await karafService.listAllFeatures(Boolean(installedOnly), credentials);
  res.json(features);
});

app.post('/api/karaf/features/install', async (req, res) => {
  const { featureName, version, credentials } = req.body || {};
  const result = await karafService.installFeature(featureName, version, credentials, (chunk) => {
    broadcastWs('karaf:log-chunk', chunk);
  });
  res.json(result);
});

app.post('/api/karaf/features/uninstall', async (req, res) => {
  const { featureName, version, credentials } = req.body || {};
  const result = await karafService.uninstallFeature(featureName, version, credentials, (chunk) => {
    broadcastWs('karaf:log-chunk', chunk);
  });
  res.json(result);
});

app.post(['/api/karaf/feature-repos', '/api/karaf/feature-repos/list'], async (req, res) => {
  const repos = await karafService.listFeatureRepositories(req.body);
  res.json(repos);
});

app.post('/api/karaf/feature-repos/add', async (req, res) => {
  const { url, credentials } = req.body || {};
  const result = await karafService.addFeatureRepository(url, credentials, (chunk) => {
    broadcastWs('karaf:log-chunk', chunk);
  });
  res.json(result);
});

app.post('/api/karaf/feature-repos/remove', async (req, res) => {
  const { nameOrUrl, credentials } = req.body || {};
  const result = await karafService.removeFeatureRepository(nameOrUrl, credentials, (chunk) => {
    broadcastWs('karaf:log-chunk', chunk);
  });
  res.json(result);
});

app.post('/api/karaf/feature-repos/refresh', async (req, res) => {
  const { nameOrUrl, credentials } = req.body || {};
  const result = await karafService.refreshFeatureRepository(nameOrUrl, credentials, (chunk) => {
    broadcastWs('karaf:log-chunk', chunk);
  });
  res.json(result);
});

// Monitor de Memória JVM (JMX / Karaf)
app.all('/api/karaf/jvm-memory', async (req, res) => {
  try {
    const credentials = req.method === 'POST' ? req.body : undefined;
    const metrics = await karafService.getJvmMemoryMetrics(credentials);
    res.json(metrics);
  } catch (err: any) {
    res.status(500).json({ error: err.message || 'Falha ao obter métricas de memória JVM' });
  }
});

app.post('/api/karaf/gc', async (req, res) => {
  try {
    const result = await karafService.triggerGarbageCollection(req.body);
    res.json(result);
  } catch (err: any) {
    res.status(500).json({ success: false, output: err.message || 'Falha ao disparar Garbage Collection' });
  }
});

// Log Analyzer & Destaque de Exceções
app.post('/api/karaf/analyze-log', (req, res) => {
  const { content } = req.body || {};
  res.json(karafService.analyzeLogText(content || ''));
});

// Rotina 801: Catálogo Oficial e Instalação de Serviços Web
app.use('/api/routine801', createRoutine801PlanRouter(new Routine801PlanService(() => configService.getSettings(), karafService, routine801Service)));
app.get('/api/routine801/instalacao', async (req, res) => {
  try {
    const url = req.query.url ? String(req.query.url) : undefined;
    const data = await routine801Service.fetchInstallations(url);
    res.json(data);
  } catch (err: any) {
    res.status(500).json({ error: err?.message || 'Falha ao buscar instalações' });
  }
});

app.get('/api/routine801/atualizacao', async (req, res) => {
  try {
    const url = req.query.url ? String(req.query.url) : undefined;
    const data = await routine801Service.fetchUpdates(url);
    res.json(data);
  } catch (err: any) {
    res.status(500).json({ error: err?.message || 'Falha ao buscar atualizações' });
  }
});

app.get('/api/routine801/health', async (req, res) => {
  const url = req.query.url ? String(req.query.url) : undefined;
  const result = await routine801Service.checkServerHealth(url);
  res.json(result);
});

app.post('/api/routine801/install', async (req, res) => {
  try {
    const result = await routine801Service.installFeatures(req.body, (chunk) => {
      broadcastWs('karaf:log-chunk', chunk);
    });
    res.json(result);
  } catch (err: any) {
    res.status(500).json({ error: err?.message || 'Falha ao instalar pacotes da Rotina 801' });
  }
});

// 13. Operações Git Avançadas
app.post('/api/git/checkout', async (req, res) => {
  const { projectPath, branchName, createNew, baseBranch } = req.body;
  if (!isSafeLocalPath(projectPath)) {
    return res.status(400).json({ success: false, output: 'Caminho de projeto inválido.' });
  }
  const result = await gitAzureService.checkoutBranch(projectPath, branchName, createNew, baseBranch);
  res.json(result);
});

app.post('/api/git/create-task-branch', async (req, res) => {
  const { projectPath, taskId, title, prefix, baseBranch } = req.body;
  if (!isSafeLocalPath(projectPath)) {
    return res.status(400).json({ success: false, output: 'Caminho de projeto inválido.', branchName: '' });
  }
  const result = await gitAzureService.createTaskBranch(projectPath, { taskId, title, prefix, baseBranch });
  res.json(result);
});

app.post('/api/git/open-file-in-ide', async (req, res) => {
  const { projectPath, relativePath } = req.body;
  if (!isSafeLocalPath(projectPath) || !isSafeLocalPath(relativePath)) {
    return res.status(400).json({ success: false, error: 'Caminho inválido.' });
  }
  const result = await gitAzureService.openFileInIde(projectPath, relativePath);
  res.json(result);
});

app.get('/api/git/tasks', async (req, res) => {
  const projectPath = req.query.path ? String(req.query.path) : undefined;
  const query = req.query.query ? String(req.query.query) : undefined;
  if (projectPath && !isSafeLocalPath(projectPath)) {
    return res.status(400).json([]);
  }
  const tasks = await gitAzureService.fetchTasks(projectPath, query);
  res.json(tasks);
});

app.post('/api/git/commit-push', async (req, res) => {
  const { projectPath, message } = req.body;
  if (!isSafeLocalPath(projectPath)) {
    return res.status(400).json({ success: false, output: 'Caminho de projeto inválido.' });
  }
  const result = await gitAzureService.commitAndPush(projectPath, message);
  res.json(result);
});

app.get('/api/git/branch-publish-status', async (req, res) => {
  const projectPath = String(req.query.path || '');
  if (!isSafeLocalPath(projectPath)) {
    return res.status(400).json(null);
  }
  res.json(await gitAzureService.getBranchPublishStatus(projectPath));
});

app.post('/api/git/publish-branch', async (req, res) => {
  const { projectPath } = req.body;
  if (!isSafeLocalPath(projectPath)) {
    return res.status(400).json({ success: false, output: 'Caminho de projeto inválido.' });
  }
  res.json(await gitAzureService.publishBranch(projectPath));
});

app.get('/api/git/commits', async (req, res) => {
  const projectPath = String(req.query.path || '');
  const limit = Number(req.query.limit) || 10;
  if (!isSafeLocalPath(projectPath)) {
    return res.status(400).json([]);
  }
  const commits = await gitAzureService.getCommitHistory(projectPath, limit);
  res.json(commits);
});

app.get('/api/git/status-details', async (req, res) => {
  const projectPath = String(req.query.path || '');
  if (!isSafeLocalPath(projectPath)) {
    return res.status(400).json([]);
  }
  const statuses = await gitAzureService.getStatusDetails(projectPath);
  res.json(statuses);
});

app.get('/api/git/diff', async (req, res) => {
  const projectPath = String(req.query.path || '');
  const targetFile = req.query.file ? String(req.query.file) : undefined;
  if (!isSafeLocalPath(projectPath)) {
    return res.status(400).json({ success: false, diff: '', files: [], error: 'Caminho inválido' });
  }
  const result = await gitAzureService.getDiff(projectPath, targetFile);
  res.json(result);
});

app.get('/api/git/uncommitted-counts', async (_req, res) => {
  res.json(await gitAzureService.getUncommittedCounts());
});

app.get('/api/git/unpushed-counts', async (_req, res) => {
  res.json(await gitAzureService.getUnpushedCounts());
});

// 14. Exportação / Importação de Configurações
app.get('/api/settings/export', async (req, res) => {
  const sanitize = req.query.sanitize !== 'false';
  const json = configService.exportSettings(sanitize);
  res.json({ json });
});

app.post('/api/settings/import', async (req, res) => {
  const { json } = req.body;
  const result = configService.importSettings(json);
  res.json(result);
});

// 15. Explain Plan do Banco de Dados
app.post('/api/db/explain', async (req, res) => {
  const { config, sql } = req.body;
  const result = await databaseService.explainPlan(config, sql);
  res.json(result);
});

// 16. Monitoramento de Logs em Tempo Real (Tail -f)
app.post('/api/logs/start-watch', async (req, res) => {
  const { sourceId, filePath, initialLines, encoding } = req.body;
  try {
    const result = await logWatcherService.startWatch(
      sourceId,
      filePath,
      (event) => {
        broadcastWs('logs:chunk', event);
      },
      initialLines,
      encoding
    );
    res.json(result);
  } catch (err: any) {
    res.status(500).json({ error: err.message || 'Erro ao iniciar observação de log' });
  }
});

app.post('/api/logs/stop-watch', (req, res) => {
  const { sourceId } = req.body;
  const success = logWatcherService.stopWatch(sourceId);
  res.json({ success });
});

app.post('/api/logs/check-file', (req, res) => {
  const { filePath, sourceId } = req.body;
  const status = logWatcherService.checkFile(filePath, sourceId);
  res.json(status);
});

app.post('/api/logs/clear-file', async (req, res) => {
  const { filePath } = req.body;
  const success = await logWatcherService.clearLogFile(filePath);
  res.json({ success });
});

// ==========================================
// Rotas de APM & Ingestão OpenTelemetry (OTLP/HTTP)
// ==========================================

// Ingestão OTLP (JSON ou Protobuf, gzip/deflate) e simplificada — mesma decodificação do
// receptor embutido. O corpo chega cru porque o parser JSON global pula estas rotas.
app.post(
  OTLP_TRACE_INGEST_PATHS,
  // express.raw já descomprime gzip/deflate e aplica o limite ao corpo descomprimido
  express.raw({ type: () => true, limit: MAX_OTLP_BODY_BYTES }),
  async (req, res) => {
    try {
      const body = Buffer.isBuffer(req.body) ? req.body : Buffer.alloc(0);
      const result = await apmService.ingestOtlpBody(body, req.headers['content-type']);
      if (result.format === 'protobuf') {
        res.status(200).type('application/x-protobuf').send(Buffer.alloc(0));
      } else {
        res.json({ status: 'success', ingestedSpans: result.ingestedSpans, updatedTraces: result.updatedTraces });
      }
    } catch (err: any) {
      const statusCode = err instanceof ApmIngestError ? err.statusCode : 400;
      res.status(statusCode).json({ error: 'Erro ao processar traces OTLP', message: err?.message });
    }
  }
);

const apmFilterSchema = z.object({
  serviceName: z.string().optional(),
  search: z.string().optional(),
  hasError: z.boolean().optional(),
  hasDatabaseQuery: z.boolean().optional(),
  minDurationMs: z.number().optional(),
  maxDurationMs: z.number().optional(),
  limit: z.number().int().positive().optional(),
  startTimeMs: z.number().optional(),
  endTimeMs: z.number().optional(),
  sortBy: z.enum(['time', 'duration']).optional(),
  slowOnly: z.boolean().optional()
});

// Consultas e Operações REST
app.get('/api/apm/overview', (req, res) => {
  const serviceName = typeof req.query.serviceName === 'string' ? req.query.serviceName : undefined;
  res.json(apmService.getOverview({ serviceName }));
});

app.post('/api/apm/traces', (req, res) => {
  const parsed = apmFilterSchema.safeParse(req.body || {});
  if (!parsed.success) {
    return res.status(400).json({ error: 'Filtro de traces inválido.', details: parsed.error.issues });
  }
  const filter: ApmFilter = parsed.data;
  res.json(apmService.getTraces(filter));
});

app.get('/api/apm/traces/:id', (req, res) => {
  const details = apmService.getTraceDetails(req.params.id);
  if (!details) {
    return res.status(404).json({ error: 'Trace não encontrado' });
  }
  res.json(details);
});

app.get('/api/apm/services', (_req, res) => {
  res.json(apmService.getServices());
});

app.get('/api/apm/receiver-status', (_req, res) => {
  res.json(apmService.getReceiverStatus());
});

app.delete('/api/apm/traces', (_req, res) => {
  apmService.clear();
  res.json({ success: true });
});

app.post('/api/apm/receiver-port', async (req, res) => {
  const parsed = z.object({ port: z.number().int() }).safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: 'Informe a porta do receptor como número inteiro.', details: parsed.error.issues });
  }
  res.json(await apmService.changeReceiverPort(parsed.data.port));
});

// --- Validador Regressivo & Asserções de Qualidade (QA Studio) ---
app.get('/api/qa/templates', async (_req, res) => {
  try {
    const list = await qaRegressionService.listTemplates();
    res.json(list);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/qa/templates/:id', async (req, res) => {
  try {
    const tmpl = await qaRegressionService.getTemplate(req.params.id);
    if (!tmpl) return res.status(404).json({ error: 'Template não encontrado.' });
    res.json(tmpl);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/qa/templates', async (req, res) => {
  try {
    const saved = await qaRegressionService.saveTemplate(req.body);
    res.json(saved);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

app.delete('/api/qa/templates/:id', async (req, res) => {
  try {
    const success = await qaRegressionService.deleteTemplate(req.params.id);
    res.json({ success });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/qa/execute', async (req, res) => {
  try {
    const result = await qaRegressionService.executeSuite(req.body);
    res.json(result);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/qa/templates-dir', (_req, res) => {
  res.json({ path: qaRegressionService.getTemplatesDir() });
});

app.post('/api/qa/payloads/search', async (req, res) => {
  try {
    const { filter, connectionId } = req.body || {};
    const result = await qaPayloadService.searchPayloads(filter, connectionId);
    res.json(result);
  } catch (err: any) {
    res.status(500).json({ success: false, totalFound: 0, items: [], error: err.message });
  }
});

app.post('/api/qa/payloads/fetch-api', async (req, res) => {
  try {
    const result = await qaPayloadService.fetchPayloadFromApi(req.body);
    res.json(result);
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// --- Runner de Testes Automatizados ---
app.get('/api/test-runner/list', (_req, res) => {
  res.json(testRunnerService.getRunners());
});

app.post('/api/test-runner/save', (req, res) => {
  try {
    const saved = testRunnerService.saveRunner(req.body);
    res.json(saved);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

app.delete('/api/test-runner/:id', (req, res) => {
  testRunnerService.deleteRunner(req.params.id);
  res.json({ success: true });
});

app.post('/api/test-runner/execute', async (req, res) => {
  try {
    // O bridge web manda `{ id }` quando o renderer passa só o id; config completa vem com `type`
    const target = req.body?.type ? req.body : String(req.body?.id ?? '');
    const runnerId = req.body?.id;
    const result = await testRunnerService.executeRunner(target, (chunk) => {
      broadcastWs('test-runner:chunk', { runnerId, chunk });
    });
    res.json(result);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/test-runner/abort', (_req, res) => {
  const success = testRunnerService.abortExecution();
  res.json({ success });
});

app.get('/api/test-runner/history', (_req, res) => {
  res.json(testRunnerService.getHistory());
});

app.post('/api/test-runner/clear-history', (_req, res) => {
  testRunnerService.clearHistory();
  res.json({ success: true });
});

// --- Rotas TAUT-Mississauga (Cypress / QA Hub) ---
app.get('/api/taut/status', async (req, res) => {
  try {
    const status = await tautAutomationService.getProjectStatus(req.query.path as string);
    res.json(status);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/taut/path', (req, res) => {
  try {
    tautAutomationService.saveProjectPath(req.body.path);
    res.json({ success: true });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/taut/coverage', async (req, res) => {
  try {
    const report = await tautAutomationService.getCoverage(req.query.path as string);
    res.json(report);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/taut/specs', async (req, res) => {
  try {
    const specs = await tautAutomationService.listSpecs(req.query.path as string);
    res.json(specs);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/taut/sync-env', async (req, res) => {
  try {
    const result = await tautAutomationService.syncEnvFromDevManager(req.body.customPath, req.body.connectionId);
    res.json(result);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/taut/intake', async (req, res) => {
  try {
    const result = await tautAutomationService.processCsvIntake(req.body.csvFile, req.body.projectPath);
    res.json(result);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/taut/run', async (req, res) => {
  try {
    const result = await tautAutomationService.runTests(req.body, (chunk) => {
      broadcastWs('taut:chunk', { chunk });
    });
    res.json(result);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/taut/abort', (_req, res) => {
  const success = tautAutomationService.abortExecution();
  res.json({ success });
});

app.use('/api/http-client', createHttpClientRouter(httpClientService, httpCollectionService));
app.use('/api/karaf/stream', createKarafStreamRouter(karafService, broadcastWs));
app.use('/api/karaf/install', createKarafInstallRouter(configService));
app.use('/api/winthor', createLocalWinthorRouter(configService));
app.use('/api/deploy', createDeployWorkspaceRouter(new PomGraphService(configService)));
app.use('/api/db', createDatabaseCompareRouter(databaseService));
app.use('/api/db', createDatabaseCodeRouter(databaseService));
app.use('/api/delphi', createDelphiRouter(new DelphiBuildService(configService, windowsService), broadcastWs));
app.use(
  '/api/integration',
  createIntegrationRouter(
    new IntegrationTraceService(configService, databaseService, networkService, windowsService, httpClientService, {
      logWatcherService,
      apmTraces: apmService
    })
  )
);
app.use('/api/azure-pipelines', createAzurePipelineRouter(new AzurePipelineService(configService)));
app.use('/api/scenario-history', createScenarioHistoryRouter(new ScenarioHistoryService(configService)));
app.use('/api/api-scenarios', createApiScenarioRouter(new ApiScenarioService(configService, databaseService), broadcastWs));
app.use('/api/auth-lockout', createAuthLockoutRouter(new AuthLockoutTestService(configService), broadcastWs, usageMetricsService));
app.use('/api/knowledge-base', createKnowledgeBaseRouter(new KnowledgeBaseService(configService, llmService), broadcastWs));
app.use('/api/tdn-doc', createTdnDocRouter(new TdnDocService({ getSettings: () => configService.getSettings(), fetchImpl: fetch, llm: llmService })));
app.use('/api/support-ticket', createSupportTicketRouter(new SupportTicketService({ appVersion })));
app.use('/api/terminal', createTerminalRouter(new TerminalSessionService(), broadcastWs, configService));

// Servir Frontend SPA estático se compilado
const clientDist = path.resolve(__dirname, '../../dist');
if (fs.existsSync(clientDist)) {
  app.use(express.static(clientDist));
  app.get('*', (_req, res) => {
    res.sendFile(path.join(clientDist, 'index.html'));
  });
}

app.use(jsonErrorHandler);

const PORT = parseInt(process.env.PORT || '3000', 10);
const HOST = process.env.HOST || (process.env.DOCKER_CONTAINER ? '0.0.0.0' : '127.0.0.1');

server.listen(PORT, HOST, () => {
  console.log(`\r\n=================================================`);
  console.log(`🚀 Hub Manager Web Server Online!`);
  console.log(`🌐 Acesso Web: http://${HOST}:${PORT}`);
  console.log(`📡 WebSocket:  ws://${HOST}:${PORT}/ws`);
  console.log(`📁 Modo:       ${process.env.DOCKER_CONTAINER ? 'Docker Container' : 'Local Node.js'}`);
  console.log(`=================================================\r\n`);
});
