import fs from 'fs';
import path from 'path';
import type { ConfigService } from './ConfigService';
import type { EvidenceService } from './EvidenceService';
import type { ScenarioHistoryService } from './ScenarioHistoryService';
import type { ScenarioRunRecord } from '../../shared/scenarioHistoryTypes';
import { maskSecrets } from '../../shared/authLockoutAnalysis';

function redactSensitiveQueryParameters(url: string): string {
  const start = url.indexOf('?');
  if (start < 0) return url;
  const hash = url.indexOf('#', start);
  const end = hash < 0 ? url.length : hash;
  const query = url.slice(start + 1, end).split('&').map((part) => {
    const equal = part.indexOf('=');
    if (equal < 0) return part;
    let name = part.slice(0, equal);
    try { name = decodeURIComponent(name.replace(/\+/g, ' ')); } catch {}
    return isSensitiveName(name) ? `${part.slice(0, equal + 1)}***` : part;
  }).join('&');
  return `${url.slice(0, start + 1)}${query}${url.slice(end)}`;
}
function isSensitiveName(name: string): boolean {
  const normalized = name.replace(/([a-z0-9])([A-Z])/g, '$1_$2').replace(/[^a-z0-9]+/gi, '_').toLowerCase();
  return /(?:^|_)(?:auth|authorization|cookie|credential|credentials|jwt|password|passwd|pwd|secret|sig|signature|token)(?:_|$)|(?:^|_)(?:x_?)?api_?key(?:_|$)|(?:^|_)key$/.test(normalized);
}
const SENSITIVE_PAIR_PATTERN = /(["']?)([a-z][\w.-]*)\1(\s*[:=]\s*)("(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|[^\s,;&}\]]+)/gi;
function sanitizeText(value: string, secrets: readonly string[]): string {
  const masked = maskSecrets(value, secrets, Math.max(value.length, 1), true).replace(
    SENSITIVE_PAIR_PATTERN,
    (match, quote: string, name: string, separator: string, raw: string) => {
      if (!isSensitiveName(name)) return match;
      const q = raw[0] === '"' || raw[0] === "'" ? raw[0] : '';
      return `${quote}${name}${quote}${separator}${q}***${q}`;
    }
  );
  return masked.replace(/https?:\/\/[^\s"'<>]+/gi, (url) => {
    const match = url.match(/^(https?:\/\/)([^/?#]*)(.*)$/i);
    if (!match) return url;
    const authority = match[2].includes('@') ? `***:***@${match[2].split('@').pop()}` : match[2];
    return `${match[1]}${authority}${redactSensitiveQueryParameters(match[3])}`;
  });
}
function sanitizeJson(value: unknown, secrets: readonly string[]): unknown {
  if (Array.isArray(value)) return value.map((item) => sanitizeJson(item, secrets));
  if (value && typeof value === 'object') return Object.fromEntries(Object.entries(value).map(([key, item]) =>
    [key, isSensitiveName(key) ? '***' : sanitizeJson(item, secrets)]));
  return typeof value === 'string' ? sanitizeText(value, secrets) : value;
}
function sanitizeBody(body: string, secrets: readonly string[]): string {
  try { return JSON.stringify(sanitizeJson(JSON.parse(body), secrets), null, 2); }
  catch { return sanitizeText(body, secrets); }
}
function addSecret(value: unknown, secrets: string[]): void {
  const secret = typeof value === 'string' ? value.trim() : ''; if (secret.length >= 4 && secret !== '***' && !/^(?:bearer|basic)$/i.test(secret)) secrets.push(secret);
}
function collectSensitive(value: unknown, secrets: string[], sensitive = false): void {
  if (Array.isArray(value)) value.forEach((item) => collectSensitive(item, secrets, sensitive));
  else if (value && typeof value === 'object') {
    Object.entries(value).forEach(([key, item]) => collectSensitive(item, secrets, sensitive || isSensitiveName(key)));
  } else if (typeof value === 'string') {
    if (sensitive) {
      addSecret(value, secrets);
      value.split(/[\s;,]+/).forEach((part) => addSecret(part.split('=').pop(), secrets));
    } else {
      try { collectSensitive(JSON.parse(value), secrets); return; } catch {}
      value.replace(SENSITIVE_PAIR_PATTERN, (match, _quote: string, key: string, _separator: string, raw: string) => {
        if (isSensitiveName(key)) addSecret(raw.replace(/^["']|["']$/g, ''), secrets);
        return match;
      });
    }
  }
}
function collectApiSecrets(api: NonNullable<ScenarioRunRecord['api']>): string[] {
  const secrets: string[] = [];
  collectSensitive(api.request, secrets);
  collectSensitive(api.response, secrets);
  try {
    const url = new URL(api.request.url);
    [url.username, url.password].forEach((part) => { addSecret(part, secrets); try { addSecret(decodeURIComponent(part), secrets); } catch {} });
    url.searchParams.forEach((value, key) => { if (isSensitiveName(key)) addSecret(value, secrets); });
  } catch {}
  return secrets;
}
function sanitizeHeaders(headers: Record<string, string> | undefined, secrets: readonly string[]): Record<string, string> | undefined {
  return headers && Object.fromEntries(Object.entries(headers).map(([key, value]) =>
    [key, isSensitiveName(key) ? '***' : sanitizeText(value, secrets)]));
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
      const api = record.api!;
      const secrets = collectApiSecrets(api);
      const safeRequest = {
        ...api.request,
        url: sanitizeText(api.request.url, secrets),
        ...(api.request.headers ? { headers: sanitizeHeaders(api.request.headers, secrets) } : {}),
        ...(api.request.body !== undefined ? { body: sanitizeBody(api.request.body, secrets) } : {})
      };
      const safeResponse = api.response ? {
        ...api.response,
        headers: sanitizeHeaders(api.response.headers, secrets) ?? {},
        body: sanitizeBody(api.response.body, secrets),
        ...(api.response.error !== undefined ? { error: sanitizeText(api.response.error, secrets) } : {})
      } : undefined;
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
          session = this.evidenceService.addStep(session.id, null, sanitizeText(rule.label, secrets), {
            expected: sanitizeText(rule.expected, secrets)
          });
          const step = session.steps[session.steps.length - 1];
          session = this.evidenceService.updateStep(session.id, step.id, {
            actual: sanitizeText(rule.actual, secrets),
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
          const safeError = sanitizeText(error, secrets);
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
        request: JSON.stringify(safeRequest, null, 2),
        response: safeResponse ? JSON.stringify(safeResponse, null, 2) : undefined,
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
