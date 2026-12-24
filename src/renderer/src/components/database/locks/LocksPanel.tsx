import React, { useMemo } from 'react';
import { Unlock, RefreshCw } from 'lucide-react';
import type { DatabaseConnectionConfig } from '../../../../../shared/types';
import { useDatabaseLocks } from '../../../hooks/database/useDatabaseLocks';
import { lockGrants, lockTree, type LockNode } from '../../../utils/lockTree';
import { SqlErrorPanel } from '../SqlErrorPanel';
import { SqlSnippetBox } from '../SqlSnippetBox';
import { TracerEmptyState } from '../tracer/TracerEmptyState';
import { LockSessionCard } from './LockSessionCard';

interface LocksPanelProps {
  connection: DatabaseConnectionConfig;
  /** Abre um comando em outra aba, sem executar. */
  onOpenSql: (sql: string) => void;
}

const NO_PERMISSION = /ORA-(00942|01031)/;
const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

const LockBranch: React.FC<{ node: LockNode; isHead?: boolean; onOpenSql: (sql: string) => void }> = ({ node, isHead = false, onOpenSql }) => (
  <div>
    <LockSessionCard session={node.session} isBlocker={isHead || node.waiting.length > 0} onOpenSql={onOpenSql} />
    {node.waiting.length > 0 && (
      <ul aria-label={`Esperando a sessão ${node.session.id}`} className="mt-2 ml-4 space-y-2 border-l-2 border-danger/30 pl-4">
        {node.waiting.map((child) => (
          <li key={child.session.id}>
            <LockBranch node={child} onOpenSql={onOpenSql} />
          </li>
        ))}
      </ul>
    )}
  </div>
);

/** Quem trava quem agora, e quem segura tabela com a transação aberta. */
export const LocksPanel: React.FC<LocksPanelProps> = ({ connection, onOpenSql }) => {
  const { read, isLoading, autoRefresh, setAutoRefresh, load } = useDatabaseLocks(connection);
  const result = read?.result;
  const tree = useMemo(() => lockTree(result?.sessions ?? []), [result]);

  if (result && !result.supported) {
    return <TracerEmptyState icon={<Unlock className="mx-auto h-8 w-8 opacity-30" />} title="Travas disponíveis para Oracle e PostgreSQL." subtitle="Escolha uma conexão de um desses bancos na lateral." />;
  }

  const isFree = result?.success && tree.blockers.length === 0;
  return (
    <div className="space-y-4 p-3 text-xs">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <p data-testid="locks-summary" role="status" className="font-semibold text-foreground">
          {!result && 'Lendo as sessões do banco...'}
          {isFree && 'Ninguém está esperando.'}
          {result?.success && tree.blockers.length > 0 && `${plural(tree.waitingCount, 'sessão esperando', 'sessões esperando')}.`}
        </p>
        <button type="button" onClick={() => void load()} disabled={isLoading} className="flex items-center gap-1.5 font-semibold text-primary hover:underline disabled:opacity-60 cursor-pointer">
          <RefreshCw className={`h-3.5 w-3.5 ${isLoading ? 'animate-spin' : ''}`} /> Atualizar
        </button>
        <label className="flex items-center gap-1.5 cursor-pointer">
          <input type="checkbox" checked={autoRefresh} onChange={(e) => setAutoRefresh(e.target.checked)} className="accent-primary" />A cada 5 segundos
        </label>
        {read && <span className="text-muted-foreground">Lido às {read.at.toLocaleTimeString('pt-BR')}</span>}
      </div>

      {result && !result.success && NO_PERMISSION.test(result.error ?? '') && (
        <section role="alert" className="space-y-2 rounded-xl border border-danger/30 bg-danger/5 p-4">
          <h3 className="text-sm font-semibold">O usuário da conexão não pode ver as sessões do banco</h3>
          <p>Peça a quem administra o banco para rodar os comandos abaixo e atualize esta aba.</p>
          <SqlSnippetBox label="Permissão de leitura" code={lockGrants(connection.user || 'USUARIO')} />
        </section>
      )}
      {result && !result.success && !NO_PERMISSION.test(result.error ?? '') && <SqlErrorPanel fallbackTitle="Não deu para ler as travas" error={result.error ?? ''} sql="" connection={connection} />}

      {tree.blockers.length > 0 && (
        <section aria-label="Quem está travando" className="space-y-3">
          <h3 className="font-semibold text-muted-foreground">Quem está travando, e quem espera por ele</h3>
          <div className="grid items-start gap-3 xl:grid-cols-2">
            {tree.blockers.map((node) => (
              <LockBranch key={node.session.id} node={node} isHead onOpenSql={onOpenSql} />
            ))}
          </div>
        </section>
      )}

      {tree.idleHolders.length > 0 && (
        <section aria-label="Transações abertas" className="space-y-3">
          <h3 className="font-semibold text-muted-foreground">Transações abertas, sem ninguém esperando</h3>
          <div className="grid items-start gap-3 xl:grid-cols-2">
            {tree.idleHolders.map((s) => (
              <LockSessionCard key={s.id} session={s} onOpenSql={onOpenSql} />
            ))}
          </div>
        </section>
      )}
    </div>
  );
};
