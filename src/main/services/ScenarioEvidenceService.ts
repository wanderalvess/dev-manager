import fs from 'fs';
import path from 'path';
import type { ConfigService } from './ConfigService';
import type { EvidenceService } from './EvidenceService';
import type { ScenarioHistoryService } from './ScenarioHistoryService';
import type { ScenarioRunRecord } from '../../shared/scenarioHistoryTypes';
import { createApiEvidenceRedactor } from './scenarioEvidenceRedaction';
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
      const api = record.api!;
      const redactor = createApiEvidenceRedactor(api);
      const safeRequest = redactor.sanitizeRequest(api.request);
      const safeResponse = redactor.sanitizeResponse(api.response);
      let session = this.evidenceService.createSession({
        task: metadata?.issueKey ?? '',
        title: record.api!.scenarioName,
        kind: metadata?.kind ?? 'dev',
        tester: metadata?.responsible,
        environment: metadata?.version
      });
      sessionId = session.id;

      if (api.rules.length) {
        for (const rule of api.rules) {
          session = this.evidenceService.addStep(session.id, null, redactor.sanitizeText(rule.label), {
            expected: redactor.sanitizeText(rule.expected)
          });
          const step = session.steps[session.steps.length - 1];
          session = this.evidenceService.updateStep(session.id, step.id, {
            actual: redactor.sanitizeText(rule.actual),
            result: rule.passed ? 'passed' : 'failed'
          });
        }
      } else {
        session = this.evidenceService.addStep(session.id, null, 'Execução da API');
        const step = session.steps[0];
        const actualParts: string[] = [];
        if (safeResponse) {
          actualParts.push(`HTTP ${safeResponse.status}`);
          if (safeResponse.body) actualParts.push(safeResponse.body);
        }
        for (const error of [api.error, api.response?.error]) {
          if (!error) continue;
          const safeError = redactor.sanitizeText(error);
          if (!actualParts.includes(safeError)) actualParts.push(safeError);
        }
        const actual = actualParts.length ? actualParts.join('\n') : 'Sem resposta da API.';
        session = this.evidenceService.updateStep(session.id, step.id, {
          actual: redactor.sanitizeText(actual),
          result: api.success ? 'passed' : 'failed'
        });
      }

      const firstStep = session.steps[0];
      this.evidenceService.addBlock(session.id, firstStep.id, {
        kind: 'api',
        phase: 'single',
        title: 'Execução da API',
        request: JSON.stringify(safeRequest, null, 2),
        response: safeResponse ? JSON.stringify(safeResponse, null, 2) : undefined,
        meta: `HTTP ${api.response?.status ?? 0} · ${api.response?.durationMs ?? record.durationMs} ms · requestId ${api.requestId} · historyRunId ${record.id}`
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
