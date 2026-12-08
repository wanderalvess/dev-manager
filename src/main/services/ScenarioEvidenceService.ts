import fs from 'fs';
import path from 'path';
import type { ConfigService } from './ConfigService';
import type { EvidenceService } from './EvidenceService';
import type { ScenarioHistoryService } from './ScenarioHistoryService';
import type { ScenarioRunRecord } from '../../shared/scenarioHistoryTypes';

const SENSITIVE_URL_QUERY_PARAMETERS = new Set([
  'access_token', 'refresh_token', 'id_token', 'session_token', 'security_token', 'oauth_token', 'token', 'jwt',
  'api_key', 'apikey', 'x_api_key', 'xapi_key', 'key', 'access_key', 'password', 'passwd', 'pwd',
  'client_secret', 'secret', 'secret_key', 'private_key', 'auth', 'authorization', 'x_auth_token',
  'signature', 'sig', 'x_amz_signature', 'x_amz_credential', 'x_amz_security_token', 'credential'
]);

function redactSensitiveQueryParameters(url: string): string {
  const queryStart = url.indexOf('?');
  if (queryStart < 0) return url;

  const fragmentStart = url.indexOf('#', queryStart);
  const queryEnd = fragmentStart < 0 ? url.length : fragmentStart;
  const query = url.slice(queryStart + 1, queryEnd);
  const redactedQuery = query.split('&').map((parameter) => {
    const valueStart = parameter.indexOf('=');
    if (valueStart < 0) return parameter;

    let name = parameter.slice(0, valueStart);
    try {
      name = decodeURIComponent(name.replace(/\+/g, ' '));
    } catch {
      name = parameter.slice(0, valueStart);
    }
    const normalizedName = name
      .replace(/([a-z0-9])([A-Z])/g, '$1_$2')
      .replace(/[^a-z0-9]+/gi, '_')
      .replace(/^_+|_+$/g, '')
      .toLowerCase();
    if (!SENSITIVE_URL_QUERY_PARAMETERS.has(normalizedName)) return parameter;
    return `${parameter.slice(0, valueStart + 1)}***`;
  }).join('&');

  return `${url.slice(0, queryStart + 1)}${redactedQuery}${url.slice(queryEnd)}`;
}

export interface ScenarioEvidenceMetadata {
  issueKey?: string;
  kind?: 'dev' | 'qa';
  responsible?: string;
  version?: string;
}

export interface ScenarioEvidenceResult {
  session: ReturnType<EvidenceService['get']>;
  evidencePath: string;
  reportPath: string;
  historyRunId: string;
  alreadySaved: boolean;
}

type HistoryReader = Pick<ScenarioHistoryService, 'get' | 'list'>;

/** Converte uma execução já persistida da Validação de API em uma sessão de Evidências. */
export class ScenarioEvidenceService {
  private queue: Promise<void> = Promise.resolve();

  constructor(
    private readonly configService: Pick<ConfigService, 'getConfigFilePath'>,
    private readonly history: HistoryReader,
    private readonly evidenceService: EvidenceService
  ) {}

  saveRunAsEvidence(executionId: string, metadata?: ScenarioEvidenceMetadata): Promise<ScenarioEvidenceResult> {
    const queued = this.queue.then(() => this.saveQueued(executionId, metadata));
    this.queue = queued.then(() => undefined, () => undefined);
    return queued;
  }

  private get indexPath(): string {
    return path.join(path.dirname(this.configService.getConfigFilePath()), 'scenario-evidence-index.json');
  }

  private async saveQueued(executionId: string, metadata?: ScenarioEvidenceMetadata): Promise<ScenarioEvidenceResult> {
    const lookup = typeof executionId === 'string' ? executionId.trim() : '';
    if (!lookup) throw new Error('Informe o ID da execução da Validação de API.');

    const record = await this.resolveRecord(lookup);
    const index = await this.readIndex();
    const existingId = index[record.id];
    if (existingId) {
      const exists = this.evidenceService.list().some((item) => item.id === existingId);
      if (exists) return this.existingResult(existingId, record.id);
      delete index[record.id];
      await this.writeIndex(index);
    }

    let sessionId: string | undefined;
    try {
      let session = this.evidenceService.createSession({
        task: metadata?.issueKey ?? '',
        title: record.api!.scenarioName,
        kind: metadata?.kind ?? 'dev',
        tester: metadata?.responsible,
        environment: metadata?.version
      });
      sessionId = session.id;
      const api = record.api!;

      if (api.rules.length) {
        for (const rule of api.rules) {
          session = this.evidenceService.addStep(session.id, null, rule.label, { expected: rule.expected });
          const step = session.steps[session.steps.length - 1];
          session = this.evidenceService.updateStep(session.id, step.id, {
            actual: rule.actual,
            result: rule.passed ? 'passed' : 'failed'
          });
        }
      } else {
        session = this.evidenceService.addStep(session.id, null, 'Execução da API');
        const step = session.steps[0];
        const actualParts: string[] = [];
        if (api.response) {
          actualParts.push(`HTTP ${api.response.status}`);
          if (api.response.body) actualParts.push(api.response.body);
        }
        for (const error of [api.error, api.response?.error]) {
          if (!error) continue;
          const safeError = redactSensitiveQueryParameters(error);
          if (!actualParts.includes(safeError)) actualParts.push(safeError);
        }
        const actual = actualParts.length ? actualParts.join('\n') : 'Sem resposta da API.';
        session = this.evidenceService.updateStep(session.id, step.id, {
          actual,
          result: api.success ? 'passed' : 'failed'
        });
      }

      const firstStep = session.steps[0];
      this.evidenceService.addBlock(session.id, firstStep.id, {
        kind: 'api',
        phase: 'single',
        title: 'Execução da API',
        request: JSON.stringify({ ...api.request, url: redactSensitiveQueryParameters(api.request.url) }, null, 2),
        response: api.response
          ? JSON.stringify({
            ...api.response,
            ...(api.response.error !== undefined
              ? { error: redactSensitiveQueryParameters(api.response.error) }
              : {})
          }, null, 2)
          : undefined,
        meta: JSON.stringify({
          historyRunId: record.id,
          requestId: api.requestId,
          status: api.response?.status ?? 0,
          durationMs: api.response?.durationMs ?? record.durationMs
        })
      });

      const report = await this.evidenceService.generateReport(session.id, false);
      session = this.evidenceService.get(session.id);
      const evidencePath = this.evidenceService.getSessionDir(session.id);
      await this.writeIndex({ ...index, [record.id]: session.id });
      return {
        session,
        evidencePath,
        reportPath: report.html,
        historyRunId: record.id,
        alreadySaved: false
      };
    } catch (error) {
      if (sessionId) {
        try {
          this.evidenceService.deleteSession(sessionId);
        } catch (cleanupError) {
          throw new Error(`${this.errorMessage(error)} Não foi possível remover a evidência incompleta: ${this.errorMessage(cleanupError)}`);
        }
      }
      throw error;
    }
  }

  private async resolveRecord(executionId: string): Promise<ScenarioRunRecord> {
    let record = await this.history.get(executionId);
    if (!record) {
      for (const item of await this.history.list('api')) {
        const candidate = await this.history.get(item.id);
        if (candidate?.kind === 'api' && candidate.api?.requestId === executionId) {
          record = candidate;
          break;
        }
      }
    }
    if (!record) throw new Error(`Execução "${executionId}" não encontrada no histórico.`);
    if (record.kind !== 'api' || !record.api) {
      throw new Error('O registro informado não é uma Validação de API.');
    }
    return record;
  }

  private async existingResult(sessionId: string, historyRunId: string): Promise<ScenarioEvidenceResult> {
    const report = await this.evidenceService.generateReport(sessionId, false);
    return {
      session: this.evidenceService.get(sessionId),
      evidencePath: this.evidenceService.getSessionDir(sessionId),
      reportPath: report.html,
      historyRunId,
      alreadySaved: true
    };
  }

  private async readIndex(): Promise<Record<string, string>> {
    try {
      const parsed: unknown = JSON.parse(await fs.promises.readFile(this.indexPath, 'utf-8'));
      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
        throw new Error('O conteúdo não é um objeto.');
      }
      const entries = Object.entries(parsed as Record<string, unknown>);
      if (entries.some(([key, value]) => !key || typeof value !== 'string')) {
        throw new Error('Há uma associação inválida.');
      }
      return parsed as Record<string, string>;
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === 'ENOENT') return {};
      throw new Error(`Não foi possível ler o índice de evidências: ${this.errorMessage(error)}`);
    }
  }

  private async writeIndex(index: Record<string, string>): Promise<void> {
    const tempPath = `${this.indexPath}.tmp`;
    try {
      await fs.promises.mkdir(path.dirname(this.indexPath), { recursive: true });
      await fs.promises.writeFile(tempPath, JSON.stringify(index, null, 2), 'utf-8');
      await fs.promises.rename(tempPath, this.indexPath);
    } catch (error) {
      try {
        await fs.promises.rm(tempPath, { force: true });
      } catch {
        // Preserva o erro de persistência original.
      }
      throw new Error(`Não foi possível gravar o índice de evidências: ${this.errorMessage(error)}`);
    }
  }

  private errorMessage(error: unknown): string {
    return error instanceof Error ? error.message : String(error);
  }
}
