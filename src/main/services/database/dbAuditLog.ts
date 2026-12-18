import fs from 'fs';
import os from 'os';
import path from 'path';
import type { DatabaseConnectionConfig } from '../../../shared/types';
import { classifySqlStatement } from '../../../shared/sqlStatementUtils';

/** Processo que executou: o app desktop, o servidor web (REST) ou o servidor MCP. */
export type DbAuditOrigin = 'app' | 'servidor' | 'mcp';

export type DbAuditAction = 'query' | 'session' | 'commit' | 'rollback' | 'insert' | 'update' | 'delete' | 'restore';

export interface DbAuditEntry {
  ts: string;
  origin: DbAuditOrigin;
  /** Usuário do sistema operacional e máquina onde o Hub rodou o comando. */
  osUser: string;
  machine: string;
  connection: { id?: string; name?: string; type: string; host: string; port: number; database: string; user: string };
  action: DbAuditAction;
  /** select, dml, ddl, plsql, commit... (classificação do Hub). */
  kind?: string;
  /** SQL com literais trocados por `?`: a auditoria não guarda CPF, nome ou valores digitados. */
  sql?: string;
  /** Só os nomes dos binds, nunca os valores. */
  bindNames?: string[];
  success: boolean;
  /** A trava de somente leitura recusou o comando antes de ele chegar ao banco. */
  blocked?: boolean;
  rowCount?: number;
  affectedRows?: number;
  durationMs?: number;
  error?: string;
}

const MAX_SQL_CHARS = 4000;
const MAX_ERROR_CHARS = 300;
/** Arquivos mensais mais antigos que isso são apagados. */
export const DB_AUDIT_RETENTION_MONTHS = 12;

/**
 * Troca literais por `?`: strings ('...', com '' escapado, e q'[...]' do Oracle) e números soltos.
 * Comentários saem inteiros: podem carregar dados colados junto da consulta.
 */
export function maskSqlLiterals(sql: string): string {
  const masked = sql
    .replace(/--[^\n]*/g, '')
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/\b[nN]?[qQ]'([[{(<])[\s\S]*?[\]})>]'/g, '?')
    .replace(/\b[nN]?[qQ]'(.)[\s\S]*?\1'/g, '?')
    .replace(/'(?:[^']|'')*'/g, '?')
    .replace(/(?<![\w$#."])[-+]?\d+(?:\.\d+)?(?:[eE][-+]?\d+)?(?![\w$#])/g, '?')
    .replace(/\s+/g, ' ')
    .trim();
  return masked.length > MAX_SQL_CHARS ? `${masked.slice(0, MAX_SQL_CHARS)}…` : masked;
}

function safeOsUser(): string {
  try {
    return os.userInfo().username;
  } catch {
    return process.env.USERNAME || process.env.USER || 'desconhecido';
  }
}

function monthFile(dir: string, date: Date): string {
  const month = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
  return path.join(dir, `db-${month}.jsonl`);
}

/** Apaga os arquivos `db-AAAA-MM.jsonl` com mais de `retentionMonths` meses. */
export function pruneAuditFiles(dir: string, now: Date, retentionMonths = DB_AUDIT_RETENTION_MONTHS): string[] {
  const limit = now.getFullYear() * 12 + now.getMonth() - retentionMonths;
  const removed: string[] = [];
  let names: string[];
  try {
    names = fs.readdirSync(dir);
  } catch {
    return removed;
  }
  for (const name of names) {
    const m = /^db-(\d{4})-(\d{2})\.jsonl$/.exec(name);
    if (!m) continue;
    if (Number(m[1]) * 12 + Number(m[2]) - 1 < limit) {
      try {
        fs.unlinkSync(path.join(dir, name));
        removed.push(name);
      } catch {
        // arquivo aberto por outro processo: fica para a próxima
      }
    }
  }
  return removed;
}

/**
 * Registro de auditoria dos comandos que o Hub roda nos bancos: quem (usuário do Windows, máquina, processo),
 * onde (conexão), o quê (SQL sem os valores) e o resultado. Um JSON por linha, um arquivo por mês, só acrescenta.
 * Nunca derruba a consulta: falha de escrita vira aviso no console.
 */
export class DbAuditLog {
  private pruned = false;
  private writeChain: Promise<void> = Promise.resolve();

  constructor(
    /** Pasta dos arquivos; sem pasta (testes, serviço sem config), não grava nada. */
    private readonly dir: string | undefined,
    private readonly origin: DbAuditOrigin = 'app',
    private readonly now: () => Date = () => new Date()
  ) {}

  get enabled(): boolean {
    return !!this.dir;
  }

  get directory(): string | undefined {
    return this.dir;
  }

  buildEntry(
    config: DatabaseConnectionConfig,
    action: DbAuditAction,
    result: {
      success: boolean;
      blocked?: boolean;
      rowCount?: number;
      affectedRows?: number;
      durationMs?: number;
      error?: string;
    },
    sql?: string,
    binds?: Record<string, any>
  ): DbAuditEntry {
    const entry: DbAuditEntry = {
      ts: this.now().toISOString(),
      origin: this.origin,
      osUser: safeOsUser(),
      machine: os.hostname(),
      connection: {
        id: config.id,
        name: config.name,
        type: config.type,
        host: config.host,
        port: Number(config.port),
        database: config.database,
        user: config.user
      },
      action,
      success: result.success
    };
    if (sql) {
      entry.kind = classifySqlStatement(sql);
      entry.sql = maskSqlLiterals(sql);
    }
    if (binds && Object.keys(binds).length > 0) entry.bindNames = Object.keys(binds);
    if (result.blocked) entry.blocked = true;
    if (result.rowCount !== undefined) entry.rowCount = result.rowCount;
    if (result.affectedRows !== undefined) entry.affectedRows = result.affectedRows;
    if (result.durationMs !== undefined) entry.durationMs = result.durationMs;
    if (result.error) entry.error = maskSqlLiterals(result.error).slice(0, MAX_ERROR_CHARS);
    return entry;
  }

  /** Acrescenta a entrada ao arquivo do mês. Devolve a promessa só para os testes aguardarem. */
  record(...args: Parameters<DbAuditLog['buildEntry']>): Promise<void> {
    const dir = this.dir;
    if (!dir) return Promise.resolve();
    const entry = this.buildEntry(...args);
    this.writeChain = this.writeChain.then(async () => {
      try {
        await fs.promises.mkdir(dir, { recursive: true });
        if (!this.pruned) {
          this.pruned = true;
          pruneAuditFiles(dir, this.now());
        }
        await fs.promises.appendFile(monthFile(dir, this.now()), `${JSON.stringify(entry)}\n`, 'utf8');
      } catch (err) {
        console.warn('[DbAuditLog] Falha ao gravar auditoria:', (err as Error).message);
      }
    });
    return this.writeChain;
  }
}
