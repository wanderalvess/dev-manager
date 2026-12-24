/** Uma sessão que trava, espera ou só segura objetos com a transação aberta. */
export interface DbLockSession {
  /** SID no Oracle, PID no PostgreSQL. */
  id: string;
  /** Sessões que ela está esperando. Vazio = não espera ninguém. */
  blockedBy: string[];
  user: string | null;
  machine: string | null;
  program: string | null;
  module: string | null;
  /** Segundos no estado atual: esperando, executando ou parada. */
  seconds: number | null;
  /** Segundos desde o início da transação; null = sem transação aberta. */
  transactionSeconds: number | null;
  sql: string | null;
  /** Falso quando a sessão está parada: `sql` é o último comando, que pode não ser o que travou. */
  isRunning: boolean;
  /** Objetos que ela segura. */
  lockedObjects: string[];
  /** Objeto que ela espera. */
  waitingFor: string | null;
  /** Aberta por este Hub. */
  isHub: boolean;
  /** Comando que encerra a sessão. O Hub nunca o executa: ele abre no editor. */
  killSql: string;
}

export interface DbLocksResult {
  success: boolean;
  /** Falso quando o Hub não sabe ler as travas deste banco. */
  supported: boolean;
  sessions: DbLockSession[];
  error?: string;
}
