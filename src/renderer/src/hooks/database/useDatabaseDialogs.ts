import { useState } from 'react';
import type { DatabaseConnectionConfig, DbObjectType } from '../../../../shared/types';
import type { CodeTarget } from '../../components/database/code/CodeModal';
import type { SpecTarget } from '../../components/database/spec/TableSpecModal';
import type { CompareSubject } from './useTableCompare';

export type DatabaseDialogsState = ReturnType<typeof useDatabaseDialogs>;

/** Janelas abertas por cima da página. A conexão de cada uma fica presa ao abrir: recarregar as conexões não a troca. */
export function useDatabaseDialogs(connection: DatabaseConnectionConfig | null) {
  const [spec, setSpec] = useState<SpecTarget | null>(null);
  const [comparing, setComparing] = useState<{ subject: CompareSubject; source: DatabaseConnectionConfig } | null>(null);
  const [code, setCode] = useState<(CodeTarget & { connection: DatabaseConnectionConfig }) | null>(null);

  return {
    spec,
    comparing,
    code,
    openSpec: (name: string, type: DbObjectType, tab?: 'ddl') => setSpec({ name, type, tab }),
    openCompare: (subject: CompareSubject) => connection && setComparing({ subject, source: connection }),
    openCode: (target: CodeTarget) => connection && setCode({ ...target, connection }),
    closeSpec: () => setSpec(null),
    closeCompare: () => setComparing(null),
    closeCode: () => setCode(null)
  };
}
