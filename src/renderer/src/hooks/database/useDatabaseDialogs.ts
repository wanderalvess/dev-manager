import { useState } from 'react';
import type { DatabaseConnectionConfig, DbObjectType, TableColumnInfo } from '../../../../shared/types';
import type { CodeTarget } from '../../components/database/code/CodeModal';
import type { SpecTarget } from '../../components/database/spec/TableSpecModal';
import type { CompareSubject } from './useTableCompare';

export type DatabaseDialogsState = ReturnType<typeof useDatabaseDialogs>;

/** Janelas abertas por cima da página. A conexão de cada uma fica presa ao abrir: recarregar as conexões não a troca. */
export function useDatabaseDialogs(connection: DatabaseConnectionConfig | null) {
  const [spec, setSpec] = useState<SpecTarget | null>(null);
  const [comparing, setComparing] = useState<{ subject: CompareSubject; source: DatabaseConnectionConfig } | null>(null);
  const [structure, setStructure] = useState<{ table?: string; source: DatabaseConnectionConfig } | null>(null);
  const [code, setCode] = useState<(CodeTarget & { connection: DatabaseConnectionConfig }) | null>(null);
  const [importing, setImporting] = useState<{ table: string; columns?: TableColumnInfo[]; connection: DatabaseConnectionConfig } | null>(null);
  const [diagram, setDiagram] = useState<{ table: string; connection: DatabaseConnectionConfig } | null>(null);

  return {
    spec,
    comparing,
    structure,
    code,
    importing,
    diagram,
    openSpec: (name: string, type: DbObjectType, tab?: 'ddl') => setSpec({ name, type, tab }),
    openCompare: (subject: CompareSubject) => connection && setComparing({ subject, source: connection }),
    openStructure: (table?: string) => connection && setStructure({ table, source: connection }),
    openCode: (target: CodeTarget) => connection && setCode({ ...target, connection }),
    openImport: (table: string, columns?: TableColumnInfo[]) => connection && setImporting({ table, columns, connection }),
    openDiagram: (table: string) => connection && setDiagram({ table, connection }),
    closeSpec: () => setSpec(null),
    closeCompare: () => setComparing(null),
    closeStructure: () => setStructure(null),
    closeCode: () => setCode(null),
    closeImport: () => setImporting(null),
    closeDiagram: () => setDiagram(null)
  };
}
