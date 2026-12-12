import { buildScenarioSummaryTable, type ScenarioSummaryColumn } from '../../shared/scenarioSummaryTable';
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
  /** Grava também entrada e saída de cada execução como .json na pasta da evidência. */
  saveJson?: boolean;
  /** Evidência única com várias execuções: acrescenta no fim o passo "Resumo dos cenários" com a tabela (padrão true). */
  summary?: boolean;
  /** Colunas extras da tabela-resumo (campo do JSON da resposta ou `rule:<trecho do rótulo>`). */
  summaryColumns?: ScenarioSummaryColumn[];
}

export interface ScenarioEvidenceResult {
  session: ReturnType<EvidenceService['get']>;
  evidencePath: string;
  reportPath: string;
  historyRunId: string;
  alreadySaved: boolean;
  /** Arquivos .json gravados (só com saveJson). */
  jsonFiles?: string[];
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

    return this.createFromRecords([record], index, `${record.id}`, {
      title: record.api!.scenarioName,
      metadata,
      prefixSteps: false
    });
  }

  /** Várias execuções em uma única sessão de Evidências (um passo/prova por execução). */
  async saveRunsAsCombinedEvidence(
    executionIds: string[],
    metadata?: ScenarioEvidenceMetadata & { title?: string }
  ): Promise<ScenarioEvidenceResult> {
    const queued = this.queue.then(() => this.saveCombinedQueued(executionIds, metadata));
    this.queue = queued.then(() => undefined, () => undefined);
    return queued;
  }

  private async saveCombinedQueued(
    executionIds: string[],
    metadata?: ScenarioEvidenceMetadata & { title?: string }
  ): Promise<ScenarioEvidenceResult> {
    const lookups = (executionIds ?? []).map((id) => (typeof id === 'string' ? id.trim() : '')).filter(Boolean);
    if (!lookups.length) throw new Error('Informe ao menos um ID de execução da Validação de API.');
    const records: ScenarioRunRecord[] = [];
    for (const lookup of lookups) {
      const record = await this.resolveRecord(lookup);
      if (!records.some((item) => item.id === record.id)) records.push(record);
    }
    const index = await this.readIndex();
    const key = `combined:${records.map((item) => item.id).sort().join('+')}`;
    const existingId = index[key];
    if (existingId) {
      if (this.evidenceService.list().some((item) => item.id === existingId)) {
        return this.existingResult(existingId, records.map((item) => item.id).join(','));
      }
      delete index[key];
      await this.writeIndex(index);
    }
    const title = metadata?.title?.trim() || (records.length === 1
      ? records[0].api!.scenarioName
      : `Validação de API (${records.length} execuções)`);
    return this.createFromRecords(records, index, key, { title, metadata, prefixSteps: records.length > 1 });
  }

  private async createFromRecords(
    records: ScenarioRunRecord[],
    index: Record<string, string>,
    indexKey: string,
    options: { title: string; metadata?: ScenarioEvidenceMetadata; prefixSteps: boolean }
  ): Promise<ScenarioEvidenceResult> {
    const { metadata } = options;
    let sessionId: string | undefined;
    try {
      let session = this.evidenceService.createSession({
        task: metadata?.issueKey ?? '',
        title: options.title,
        kind: metadata?.kind ?? 'dev',
        tester: metadata?.responsible,
        environment: metadata?.version
      });
      sessionId = session.id;
      const jsonFiles: string[] = [];
      for (const record of records) {
        session = this.addRun(session.id, record, options.prefixSteps);
        if (metadata?.saveJson) jsonFiles.push(...(await this.writeJsonFiles(session.id, record, jsonFiles.length / 2 + 1)));
      }
      if (records.length > 1 && metadata?.summary !== false) session = this.addSummary(session.id, records, metadata?.summaryColumns);
      const report = await this.evidenceService.generateReport(session.id, false);
      session = this.evidenceService.get(session.id);
      const evidencePath = this.evidenceService.getSessionDir(session.id);
      await this.writeIndex({ ...index, [indexKey]: session.id });
      return {
        session,
        evidencePath,
        reportPath: report.html,
        historyRunId: records.map((item) => item.id).join(','),
        alreadySaved: false,
        ...(metadata?.saveJson ? { jsonFiles } : {})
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

  /** Grava `<n>-<cenário>-entrada.json` e `-saida.json` (dados já mascarados) na pasta da evidência. */
  private async writeJsonFiles(sessionId: string, record: ScenarioRunRecord, n: number): Promise<string[]> {
    const api = record.api!;
    const redactor = createApiEvidenceRedactor(api);
    const slug = api.scenarioName.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-zA-Z0-9]+/g, '-').replace(/^-|-$/g, '').toLowerCase() || 'api';
    const dir = this.evidenceService.getSessionDir(sessionId);
    const files = [
      [`${n}-${slug}-entrada.json`, redactor.sanitizeRequest(api.request)],
      [`${n}-${slug}-saida.json`, redactor.sanitizeResponse(api.response) ?? null]
    ] as const;
    try {
      for (const [name, data] of files) await fs.promises.writeFile(path.join(dir, name), JSON.stringify(data, null, 2), 'utf-8');
    } catch (error) {
      throw new Error(`Não foi possível gravar os arquivos .json: ${this.errorMessage(error)}`);
    }
    return files.map(([name]) => path.join(dir, name));
  }

  /** Último passo da evidência única: a tabela com um cenário por linha, para quem revisa ver o resultado sem abrir cada passo. */
  private addSummary(sessionId: string, records: ScenarioRunRecord[], columns?: ScenarioSummaryColumn[]): ReturnType<EvidenceService['get']> {
    // Cada execução passa pelo seu próprio mascaramento antes de virar linha da tabela.
    const runs = records.map((record) => {
      const api = record.api!;
      const redactor = createApiEvidenceRedactor(api);
      return {
        ...api,
        scenarioName: redactor.sanitizeText(api.scenarioName),
        response: redactor.sanitizeResponse(api.response),
        rules: api.rules.map((rule) => ({ ...rule, label: redactor.sanitizeText(rule.label), actual: redactor.sanitizeText(rule.actual) }))
      };
    });
    const table = buildScenarioSummaryTable(runs, columns ?? []);
    const passed = runs.filter((run) => run.success).length;
    let session = this.evidenceService.addStep(sessionId, null, 'Resumo dos cenários', { expected: 'Todos os cenários conforme o esperado.' });
    const step = session.steps[session.steps.length - 1];
    session = this.evidenceService.updateStep(sessionId, step.id, {
      actual: `${passed} de ${runs.length} cenários passaram.`,
      result: passed === runs.length ? 'passed' : 'failed'
    });
    this.evidenceService.addBlock(sessionId, step.id, { kind: 'text', phase: 'single', title: 'Tabela de resultados', response: table });
    return this.evidenceService.get(sessionId);
  }

  /** Adiciona os passos e a prova de uma execução à sessão. */
  private addRun(sessionId: string, record: ScenarioRunRecord, prefixSteps: boolean): ReturnType<EvidenceService['get']> {
    const api = record.api!;
    const redactor = createApiEvidenceRedactor(api);
    const safeRequest = redactor.sanitizeRequest(api.request);
    const safeResponse = redactor.sanitizeResponse(api.response);
    const prefix = prefixSteps ? `${redactor.sanitizeText(api.scenarioName)} — ` : '';
    const firstIndex = this.evidenceService.get(sessionId).steps.length;
    let session = this.evidenceService.get(sessionId);

    if (api.rules.length) {
      // Um passo por execução, com as regras listadas: um passo por regra deixava o relatório longo e repetitivo.
      const title = prefixSteps ? redactor.sanitizeText(api.scenarioName) : 'Validação da resposta';
      const expected = api.rules.map((rule) => `• ${redactor.sanitizeText(rule.label)}: ${redactor.sanitizeText(rule.expected)}`).join('\n');
      const actual = api.rules
        .map((rule) => `${rule.passed ? '✔' : '✘'} ${redactor.sanitizeText(rule.label)}: ${redactor.sanitizeText(rule.actual)}`)
        .join('\n');
      session = this.evidenceService.addStep(sessionId, null, title, { expected });
      const step = session.steps[session.steps.length - 1];
      session = this.evidenceService.updateStep(sessionId, step.id, {
        actual,
        result: api.rules.every((rule) => rule.passed) ? 'passed' : 'failed'
      });
    } else {
      session = this.evidenceService.addStep(sessionId, null, prefix + 'Execução da API');
      const step = session.steps[session.steps.length - 1];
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
      session = this.evidenceService.updateStep(sessionId, step.id, {
        actual: redactor.sanitizeText(actual),
        result: api.success ? 'passed' : 'failed'
      });
    }

    const firstStep = session.steps[firstIndex];
    this.evidenceService.addBlock(sessionId, firstStep.id, {
      kind: 'api',
      phase: 'single',
      title: prefixSteps ? `Execução da API — ${redactor.sanitizeText(api.scenarioName)}` : 'Execução da API',
      request: JSON.stringify(safeRequest, null, 2),
      response: safeResponse ? JSON.stringify(safeResponse, null, 2) : undefined,
      meta: `HTTP ${api.response?.status ?? 0} · ${api.response?.durationMs ?? record.durationMs} ms · requestId ${api.requestId} · historyRunId ${record.id}`
    });
    return this.evidenceService.get(sessionId);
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
