import fs from 'fs';
import path from 'path';
import { randomUUID } from 'crypto';
import type { AppSettings, FeedbackEntry, FeedbackStore, FeedbackSubmitResult, Testimonial } from '../../shared/types';
import {
  FEEDBACK_MAX_ENTRIES,
  FEEDBACK_SCHEMA_VERSION,
  buildFeedbackEntry,
  buildFeedbackWebhookPayload,
  normalizeFeedbackStore,
  sanitizeFeedbackInput,
  selectTestimonials,
  shouldPromptFeedback
} from '../../shared/feedback';
import { postWebhook } from '../utils/webhookSender';
import { withFileLock } from '../utils/fileLock';
import { getAppDataDir } from './ConfigService';

const STORE_FILE = 'feedback.json';
const LOCK_FILE = 'feedback.lock';

export interface FeedbackSettingsSource {
  getSettings(): Pick<AppSettings, 'feedbackWebhookId' | 'backupWebhooks'>;
}

/** Quanto uso a pessoa já teve (a contagem de uso, issue #12) e se ela está ligada. */
export interface FeedbackUsageSource {
  getSummary(): { enabled: boolean; totalRuns: number };
}

export interface FeedbackServiceOptions {
  dir?: string;
  now?: () => Date;
  /** Envio ao webhook; trocável nos testes. */
  send?: typeof postWebhook;
  /** Nome legível do módulo para o texto do webhook (padrão: o próprio id da página). */
  moduleLabel?: (module: string) => string;
}

/**
 * Feedback dentro do app (épico #11, issue #16). Guarda nota, módulo e texto num arquivo local (escrita atômica
 * sob lock, já que app, servidor REST e MCP leem a mesma pasta) e, só se a pessoa marcar na hora, envia também
 * ao webhook configurado, o mesmo mecanismo dos backups. O nome só é guardado quando a pessoa autoriza o
 * comentário como depoimento. Ver e apagar o que foi enviado é sempre possível.
 */
export class FeedbackService {
  private readonly storePath: string;
  private readonly lockPath: string;
  private readonly now: () => Date;
  private readonly send: typeof postWebhook;
  private readonly moduleLabel: (module: string) => string;

  constructor(
    private readonly settings: FeedbackSettingsSource,
    private readonly usage: FeedbackUsageSource,
    options: FeedbackServiceOptions = {}
  ) {
    const dir = options.dir ?? getAppDataDir();
    this.storePath = path.join(dir, STORE_FILE);
    this.lockPath = path.join(dir, LOCK_FILE);
    this.now = options.now ?? (() => new Date());
    this.send = options.send ?? postWebhook;
    this.moduleLabel = options.moduleLabel ?? ((m) => m);
  }

  /** Há um webhook de feedback configurado e ligado? A interface só oferece o envio quando sim. */
  public getWebhookName(): string | null {
    return this.resolveWebhook()?.name ?? null;
  }

  public list(): FeedbackEntry[] {
    return [...this.read().entries].reverse();
  }

  /** Só os depoimentos autorizados, com nome: é o que o relatório consolidado pode levar. */
  public getTestimonials(): Testimonial[] {
    return selectTestimonials(this.read().entries);
  }

  public async submit(raw: unknown): Promise<FeedbackSubmitResult> {
    const input = sanitizeFeedbackInput(raw);
    if (!input) throw new Error('Informe uma nota de 1 a 5 e escreva um comentário.');

    const target = input.sendToWebhook ? this.resolveWebhook() : null;
    if (input.sendToWebhook && !target) throw new Error('Nenhum webhook de feedback está configurado e ligado.');

    const entry = buildFeedbackEntry(input, randomUUID(), this.now(), false);
    let webhook: FeedbackSubmitResult['webhook'];
    if (target) {
      try {
        await this.send(target, buildFeedbackWebhookPayload(target.platform, entry, this.moduleLabel(entry.module)));
        entry.sentToWebhook = true;
        webhook = { sent: true };
      } catch (err) {
        webhook = { sent: false, error: err instanceof Error ? err.message : 'Falha ao notificar o webhook.' };
      }
    }

    this.update((store) => {
      store.entries.push(entry);
      store.entries = store.entries.slice(-FEEDBACK_MAX_ENTRIES);
      // Quem acabou de dar feedback não precisa ser lembrado de novo tão cedo.
      store.lastAskedAt = this.now().toISOString();
      store.runsAtLastAsk = this.totalRuns();
    });
    return { entry, ...(webhook ? { webhook } : {}) };
  }

  public remove(id: string): boolean {
    let removed = false;
    this.update((store) => {
      const before = store.entries.length;
      store.entries = store.entries.filter((e) => e.id !== id);
      removed = store.entries.length < before;
    });
    return removed;
  }

  public clear(): void {
    this.update((store) => {
      store.entries = [];
    });
  }

  /** Pedido leve: só com a contagem de uso ligada e passado o intervalo mínimo. */
  public shouldAsk(): boolean {
    try {
      const usage = this.usage.getSummary();
      if (!usage.enabled) return false;
      return shouldPromptFeedback(this.read(), usage.totalRuns, this.now());
    } catch {
      return false;
    }
  }

  /** "Agora não": conta como pedido feito, para o lembrete não voltar tão cedo. */
  public dismissPrompt(): void {
    this.update((store) => {
      store.lastAskedAt = this.now().toISOString();
      store.runsAtLastAsk = this.totalRuns();
    });
  }

  // ----- internos -----

  private totalRuns(): number {
    try {
      return this.usage.getSummary().totalRuns;
    } catch {
      return 0;
    }
  }

  private resolveWebhook() {
    const s = this.settings.getSettings();
    if (!s.feedbackWebhookId) return null;
    const hook = (s.backupWebhooks ?? []).find((w) => w.id === s.feedbackWebhookId);
    return hook && hook.enabled && hook.endpointUrl ? hook : null;
  }

  private read(): FeedbackStore {
    try {
      return normalizeFeedbackStore(JSON.parse(fs.readFileSync(this.storePath, 'utf-8')));
    } catch {
      return normalizeFeedbackStore(null);
    }
  }

  /** Lê, altera e grava de forma atômica (arquivo temporário + rename) sob o lock entre processos. */
  private update(change: (store: FeedbackStore) => void): void {
    fs.mkdirSync(path.dirname(this.storePath), { recursive: true });
    const ok = withFileLock(this.lockPath, () => {
      const store = this.read();
      change(store);
      store.schemaVersion = FEEDBACK_SCHEMA_VERSION;
      const tmp = `${this.storePath}.${process.pid}.tmp`;
      fs.writeFileSync(tmp, JSON.stringify(store, null, 2), 'utf-8');
      fs.renameSync(tmp, this.storePath);
    });
    if (!ok) throw new Error('Não foi possível gravar o feedback agora. Tente de novo.');
  }
}
