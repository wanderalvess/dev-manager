import React from 'react';
import { Copy, Lock, Terminal } from 'lucide-react';
import type { DbLockSession } from '../../../../../shared/databaseLockTypes';
import { useCopyToClipboard } from '../../../hooks/useCopyToClipboard';
import { formatSeconds, HUB_SESSION_HINT, sessionOrigin } from '../../../utils/lockTree';

interface LockSessionCardProps {
  session: DbLockSession;
  /** Trava alguém: é a que precisa de ação. */
  isBlocker?: boolean;
  onOpenSql: (sql: string) => void;
}

function timing(s: DbLockSession): string {
  if (s.blockedBy.length > 0) return `esperando há ${formatSeconds(s.seconds)}`;
  if (s.transactionSeconds !== null) return `transação aberta há ${formatSeconds(s.transactionSeconds)}`;
  return s.seconds === null ? '' : `${s.isRunning ? 'executando' : 'parada'} há ${formatSeconds(s.seconds)}`;
}

/** Uma sessão: o que ela segura ou espera, de onde vem e o comando. */
export const LockSessionCard: React.FC<LockSessionCardProps> = ({ session, isBlocker = false, onOpenSql }) => {
  const { copy, copiedKey } = useCopyToClipboard();
  const origin = sessionOrigin(session);

  return (
    <article aria-label={`Sessão ${session.id}`} className={`rounded-lg border bg-card p-3 text-xs ${isBlocker ? 'border-danger/40' : 'border-border'}`}>
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
        <p className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1">
          {isBlocker && <Lock className="h-3.5 w-3.5 shrink-0 text-danger" aria-label="Trava outras sessões" />}
          <strong className="font-mono text-foreground">Sessão {session.id}</strong>
          {session.user && <span className="font-semibold text-foreground">{session.user}</span>}
          <span className={session.blockedBy.length > 0 ? 'font-semibold text-warning' : 'text-muted-foreground'}>{timing(session)}</span>
        </p>
        {session.killSql && (
          <button type="button" onClick={() => onOpenSql(session.killSql)} title="Abre o comando no editor, sem executar" className="flex shrink-0 items-center gap-1 font-semibold text-primary hover:underline cursor-pointer">
            <Terminal className="h-3.5 w-3.5" /> Comando para encerrar
          </button>
        )}
      </div>

      {origin && <p className="mt-1 wrap-break-word text-muted-foreground">{origin}</p>}
      {session.waitingFor && <p className="mt-1">Espera <span className="font-mono font-semibold">{session.waitingFor}</span></p>}
      {session.lockedObjects.length > 0 && (
        <p className="mt-1 wrap-break-word">
          Segura <span className="font-mono font-semibold">{session.lockedObjects.join(', ')}</span>
        </p>
      )}
      {isBlocker && !session.killSql && <p className="mt-1 text-muted-foreground">O banco não detalha esta sessão. Ela pode estar em outro nó do cluster.</p>}
      {session.isHub && session.blockedBy.length === 0 && <p className="mt-2 rounded-md bg-warning/10 px-2 py-1.5 font-semibold text-foreground">{HUB_SESSION_HINT}</p>}

      {session.sql && (
        <div className="mt-2">
          <div className="flex items-center justify-between gap-2 text-muted-foreground">
            <span>{session.isRunning ? 'Executando agora' : 'Último comando (pode não ser o que travou)'}</span>
            <button type="button" onClick={() => copy(session.sql ?? '', session.id)} className="flex items-center gap-1 font-semibold hover:text-foreground cursor-pointer">
              <Copy className="h-3 w-3" /> {copiedKey === session.id ? 'Copiado' : 'Copiar SQL'}
            </button>
          </div>
          <pre className="mt-1 max-h-28 overflow-auto rounded-md border border-border bg-background px-2 py-1.5 font-mono text-foreground whitespace-pre-wrap wrap-break-word select-text cursor-text">{session.sql}</pre>
        </div>
      )}
    </article>
  );
};
