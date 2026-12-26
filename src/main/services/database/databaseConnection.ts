import { AsyncLocalStorage } from 'async_hooks';
import { createHash } from 'crypto';
import type { DatabaseConnectionConfig } from '../../../shared/types';
import { queryTimeoutSeconds } from '../../../shared/dbQueryTimeout';
import { sshRoute, usesSsh, withSavedSshSecrets } from '../../../shared/sshTunnel';
import { sshKeyOf } from './sshTunnel';
import type { CachedConnection, DatabaseContext } from './databaseContext';

/**
 * Resolve a senha da conexão caso tenha vindo em branco/sanitizada, buscando nas
 * configurações salvas em memória através do id da conexão ou da tupla (host, port, user, database).
 */
export function resolveConnectionConfig(
  ctx: DatabaseContext,
  config: DatabaseConnectionConfig
): DatabaseConnectionConfig {
  const sshReady = !usesSsh(config) || (config.ssh!.auth === 'key' ? !!config.ssh!.passphrase : !!config.ssh!.password);
  if ((config.password && sshReady) || !ctx.configService) {
    return config;
  }
  const settings = ctx.configService.getSettings();
  const saved = settings.databaseConnections?.find(
    (c) =>
      (config.id && c.id === config.id) ||
      (c.host === config.host &&
        c.port === config.port &&
        c.user === config.user &&
        c.database === config.database)
  );
  if (!saved) return config;
  // Outro servidor SSH é outro destino: a senha do banco não vai para ele
  const password = config.password || (sshRoute(saved) === sshRoute(config) ? saved.password : undefined);
  return { ...config, password, ssh: withSavedSshSecrets(config.ssh, saved.ssh) };
}

const ownConnection = new AsyncLocalStorage<string>();

/**
 * Roda `fn` fora da conexão compartilhada. Ela atende uma operação por vez, então um comando preso numa trava
 * segura a fila inteira, inclusive a leitura que mostraria essa trava. A conexão própria também é reaproveitada.
 */
export function withOwnConnection<T>(name: string, fn: () => Promise<T>): Promise<T> {
  return ownConnection.run(name, fn);
}

function cacheKey(config: DatabaseConnectionConfig): string {
  // Tudo que muda a sessão física entra na chave; a senha só como hash, para não manter o segredo como chave de Map
  const passwordHash = config.password ? createHash('sha256').update(config.password).digest('hex').slice(0, 12) : '';
  return [
    config.type,
    config.host,
    config.port,
    config.database,
    config.user,
    queryTimeoutSeconds(config),
    passwordHash,
    config.oracleMode ?? '',
    config.oracleThickMode ? 'thick' : '',
    config.oracleClientPath ?? '',
    config.ssl ? 'ssl' : '',
    sshKeyOf(config),
    ownConnection.getStore() ?? ''
  ].join('|');
}

/**
 * Executa fn contra uma conexão do banco. Quando reuse=true, mantém a conexão
 * aberta e a compartilha entre chamadas subsequentes com a mesma config
 * (evita reabrir handshake em test -> listTables -> executeQuery), fechando-a
 * após IDLE_MS sem uso ou imediatamente em caso de erro.
 *
 * As operações na mesma conexão física são enfileiradas sequencialmente para
 * impedir colisões de pacotes de rede e desincronização de socket nos drivers
 * (especialmente Oracle thin e PostgreSQL client).
 */
export async function withConnection<T, R>(
  ctx: DatabaseContext,
  config: DatabaseConnectionConfig,
  getConn: () => Promise<T>,
  closeConn: (conn: T) => Promise<void>,
  fn: (conn: T) => Promise<R>,
  reuse = false
): Promise<R> {
  config = ctx.resolveConnectionConfig(config);
  if (!reuse) {
    const conn = await getConn();
    try {
      return await fn(conn);
    } finally {
      await closeConn(conn).catch(() => {});
    }
  }

  const key = cacheKey(config);
  let cachedPromise = ctx.connCache.get(key);
  if (!cachedPromise) {
    const opening = getConn().then((conn) => {
      const entry: CachedConnection = {
        conn,
        close: closeConn as (c: any) => Promise<void>,
        timer: undefined as any,
        queue: Promise.resolve(),
        active: 0,
        broken: false
      };
      // Caiu parada (banco reiniciado, VPN): sai do cache, e a próxima consulta já abre outra em vez de falhar
      (conn as any)?.on?.('error', () => {
        clearTimeout(entry.timer);
        entry.broken = true;
        if (ctx.connCache.get(key) === opening) ctx.connCache.delete(key);
      });
      return entry;
    });
    cachedPromise = opening;
    // Se a conexão falhar, remove a entrada para permitir uma nova tentativa
    // (sem consumir a rejeição de quem está aguardando `cachedPromise` abaixo).
    cachedPromise.catch(() => ctx.connCache.delete(key));
    ctx.connCache.set(key, cachedPromise);
  }

  const cached = await cachedPromise;

  // O timer de ociosidade conta a partir do FIM da última execução. Armado no início, ele fechava a
  // conexão no meio de uma consulta mais longa que idleMs.
  const armIdleTimer = () => {
    clearTimeout(cached.timer);
    cached.timer = setTimeout(() => {
      ctx.connCache.delete(key);
      cached.close(cached.conn).catch(() => {});
    }, ctx.idleMs);
  };

  cached.active++;
  clearTimeout(cached.timer);

  const runInQueue = () => {
    const next = cached.queue.then(() => fn(cached.conn as T));
    cached.queue = next.catch(() => {});
    return next;
  };

  try {
    const result = await runInQueue();
    cached.active--;
    if (cached.active === 0) {
      if (cached.broken) await closeConn(cached.conn as T).catch(() => {});
      else armIdleTimer();
    }
    return result;
  } catch (err) {
    cached.active--;
    clearTimeout(cached.timer);
    // Novas chamadas já não reutilizam esta conexão. Mas ela só é fechada quando ninguém mais a usa:
    // fechar com outras operações enfileiradas/em voo as derrubava com NJS-003 (invalid or closed connection),
    // mascarando o erro real (ex.: ORA-00942 no Statement Tracer, que dispara duas consultas em paralelo).
    cached.broken = true;
    if (ctx.connCache.get(key) === cachedPromise) ctx.connCache.delete(key);
    if (cached.active === 0) await closeConn(cached.conn as T).catch(() => {});
    throw err;
  }
}
