import fs from 'fs';
import path from 'path';
import type { AppSettings, UsageDays } from '../../shared/types';
import {
  buildUsageReport,
  isValidSharedFolder,
  serializeUsageReport,
  usageReportFilename,
  usageReportSharedFilename,
  validateUsageReport,
  type UsageReport,
  type UsageReportResult,
  type UsageReportStatus
} from '../../shared/usageReport';
import { sanitizeBaselineOverrides } from '../../shared/usageBaselines';
import { dayKey } from '../../shared/usageDates';
import { normalizeUserRole } from '../../shared/userRole';
import { httpRequest } from '../utils/httpRequest';
import { isSafeUrl } from '../utils/security';
import {
  backoffMs,
  countPendingDays,
  isPortalSendDue,
  isSharedWriteDue,
  safeErrorMessage,
  type UsageReportState
} from '../utils/usageReportSchedule';
import { getAppDataDir } from './ConfigService';

const STATE_FILE = 'usage-report-state.json';
const API_PATH = '/api/v1/hub-usage';
const TICK_MS = 10 * 60_000;
const FIRST_TICK_MS = 10_000;

export interface UsageReportSettingsSource {
  getSettings(): Pick<AppSettings, 'usageReport' | 'userRole' | 'usageBaselines' | 'usageMetricsEnabled'>;
}

export interface UsageReportUsageSource {
  getInstallId(): string;
  getDays(): UsageDays;
}

export interface UsageReportServiceOptions {
  dir?: string;
  now?: () => Date;
  appVersion?: string;
  post?: typeof httpRequest;
}

/**
 * Envio das métricas de uso (épico #11, issue #14). Os dois caminhos usam o MESMO payload (`getReport`):
 *  1. API do Portal Tech: `POST {url}/api/v1/hub-usage` com `X-Api-Key`, uma vez por dia e ao abrir o app, com
 *     reenvio e backoff quando o Portal não responde (fora da VPN). O relatório sempre leva os últimos 30 dias,
 *     então "fila" é só lembrar o que falhou: o mesmo `installId` e dia substitui o anterior no Portal.
 *  2. JSON: exportação manual e, opcionalmente, o próprio arquivo atualizado numa pasta compartilhada.
 *
 * Tudo desligado até a pessoa configurar, e nada é enviado com a contagem de uso desligada.
 */
export class UsageReportService {
  private readonly statePath: string;
  private readonly now: () => Date;
  private readonly appVersion: string;
  private readonly post: typeof httpRequest;
  private timer: NodeJS.Timeout | null = null;
  private first: NodeJS.Timeout | null = null;
  private busy = false;

  constructor(
    private readonly settings: UsageReportSettingsSource,
    private readonly usage: UsageReportUsageSource,
    options: UsageReportServiceOptions = {}
  ) {
    this.statePath = path.join(options.dir ?? getAppDataDir(), STATE_FILE);
    this.now = options.now ?? (() => new Date());
    this.appVersion = options.appVersion ?? 'desconhecida';
    this.post = options.post ?? httpRequest;
  }

  /** O payload único, igual para a API e para o arquivo. */
  public getReport(): UsageReport {
    const s = this.settings.getSettings();
    return buildUsageReport({
      installId: this.usage.getInstallId(),
      role: normalizeUserRole(s.userRole),
      appVersion: this.appVersion,
      days: this.usage.getDays(),
      baselines: sanitizeBaselineOverrides(s.usageBaselines),
      now: this.now()
    });
  }

  /** Exportação manual: nome e conteúdo do `hub-usage-<installId>-<data>.json`. */
  public getExport(): { filename: string; content: string } {
    const report = this.getReport();
    this.assertValid(report);
    return { filename: usageReportFilename(report.installId, dayKey(this.now())), content: serializeUsageReport(report) };
  }

  public getStatus(): UsageReportStatus {
    const cfg = this.settings.getSettings().usageReport ?? {};
    const state = this.readState();
    return {
      portalEnabled: cfg.portalEnabled === true,
      portalConfigured: this.hasPortalConfig(),
      sharedFolderEnabled: cfg.sharedFolderEnabled === true,
      sharedFolderConfigured: isValidSharedFolder(cfg.sharedFolder),
      lastSentAt: state.lastSentAt ?? null,
      pendingDays: countPendingDays(this.getReport().days.map((d) => d.date), state.lastSentDay),
      failures: state.failures ?? 0,
      lastError: state.lastError ?? null,
      nextRetryAt: state.failures ? state.nextRetryAt ?? null : null,
      sharedLastWriteAt: state.sharedLastWriteAt ?? null,
      sharedLastError: state.sharedLastError ?? null
    };
  }

  /** Envia agora à API do Portal (botão "Enviar agora" e o envio diário). Nunca lança. */
  public async sendToPortal(): Promise<UsageReportResult> {
    const cfg = this.settings.getSettings().usageReport ?? {};
    const key = cfg.portalApiKey?.trim() ?? '';
    if (!this.hasPortalConfig()) return { success: false, message: 'Informe a URL do Portal e a chave de API.' };
    const state = this.readState();
    try {
      const report = this.getReport();
      this.assertValid(report);
      const url = `${cfg.portalUrl!.trim().replace(/\/+$/, '')}${API_PATH}`;
      const res = await this.post(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-Api-Key': key },
        body: JSON.stringify(report),
        timeout: 20_000
      });
      if (!res.ok) throw new Error(`O Portal respondeu HTTP ${res.status} ${res.statusText}`.trim());
      const now = this.now();
      this.writeState({
        ...state,
        lastSentAt: now.toISOString(),
        lastSentDay: dayKey(now),
        failures: 0,
        lastError: undefined,
        lastErrorAt: undefined,
        nextRetryAt: undefined
      });
      return { success: true, message: 'Métricas enviadas ao Portal.' };
    } catch (err) {
      const failures = (state.failures ?? 0) + 1;
      const now = this.now();
      const message = safeErrorMessage(err, [key]);
      this.writeState({
        ...state,
        failures,
        lastError: message,
        lastErrorAt: now.toISOString(),
        nextRetryAt: new Date(now.getTime() + backoffMs(failures)).toISOString()
      });
      return { success: false, message };
    }
  }

  /** Grava (ou atualiza) o próprio arquivo na pasta compartilhada. Nunca lança. */
  public writeSharedFile(): UsageReportResult {
    const cfg = this.settings.getSettings().usageReport ?? {};
    if (!isValidSharedFolder(cfg.sharedFolder)) return { success: false, message: 'Informe uma pasta compartilhada válida.' };
    const state = this.readState();
    try {
      const report = this.getReport();
      this.assertValid(report);
      const target = path.join(cfg.sharedFolder.trim(), usageReportSharedFilename(report.installId));
      const tmp = `${target}.${process.pid}.tmp`;
      fs.writeFileSync(tmp, serializeUsageReport(report), 'utf-8');
      fs.renameSync(tmp, target);
      const now = this.now();
      this.writeState({ ...state, sharedLastWriteAt: now.toISOString(), sharedLastWriteDay: dayKey(now), sharedLastError: undefined });
      return { success: true, message: 'Arquivo atualizado na pasta compartilhada.' };
    } catch (err) {
      const message = safeErrorMessage(err);
      this.writeState({ ...state, sharedLastError: message });
      return { success: false, message };
    }
  }

  /** Um passo do agendador: envia o que estiver no horário. Sem contagem de uso ligada, não envia nada. */
  public async runDue(): Promise<void> {
    if (this.busy) return;
    const s = this.settings.getSettings();
    if (s.usageMetricsEnabled === false) return;
    const cfg = s.usageReport ?? {};
    this.busy = true;
    try {
      const now = this.now();
      const today = dayKey(now);
      const state = this.readState();
      if (cfg.portalEnabled && this.hasPortalConfig() && isPortalSendDue(state, today, now)) await this.sendToPortal();
      if (cfg.sharedFolderEnabled && isValidSharedFolder(cfg.sharedFolder) && isSharedWriteDue(state, today)) this.writeSharedFile();
    } finally {
      this.busy = false;
    }
  }

  /** Liga o agendador (app e servidor web): uma passada logo ao abrir e outra a cada 10 minutos. */
  public start(): void {
    if (this.timer) return;
    this.first = setTimeout(() => void this.runDue(), FIRST_TICK_MS);
    this.timer = setInterval(() => void this.runDue(), TICK_MS);
    this.first.unref?.();
    this.timer.unref?.();
  }

  public dispose(): void {
    if (this.first) clearTimeout(this.first);
    if (this.timer) clearInterval(this.timer);
    this.first = this.timer = null;
  }

  // ----- internos -----

  private hasPortalConfig(): boolean {
    const cfg = this.settings.getSettings().usageReport ?? {};
    return !!cfg.portalApiKey?.trim() && !!cfg.portalUrl && isSafeUrl(cfg.portalUrl.trim());
  }

  /** Última barreira: o que sai da máquina tem de bater com o schema. */
  private assertValid(report: UsageReport): void {
    const errors = validateUsageReport(report);
    if (errors.length > 0) throw new Error(`Relatório fora do schema: ${errors[0]}`);
  }

  private readState(): UsageReportState {
    try {
      const raw = JSON.parse(fs.readFileSync(this.statePath, 'utf-8'));
      return raw && typeof raw === 'object' ? (raw as UsageReportState) : {};
    } catch {
      return {};
    }
  }

  private writeState(state: UsageReportState): void {
    try {
      fs.mkdirSync(path.dirname(this.statePath), { recursive: true });
      const tmp = `${this.statePath}.${process.pid}.tmp`;
      fs.writeFileSync(tmp, JSON.stringify(state, null, 2), 'utf-8');
      fs.renameSync(tmp, this.statePath);
    } catch {
      /* o estado é só conveniência: perdê-lo faz o envio rodar de novo, e ele é idempotente */
    }
  }
}
