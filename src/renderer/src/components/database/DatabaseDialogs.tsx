import React from 'react';
import type { DatabaseConnectionConfig } from '../../../../shared/types';
import type { DatabaseTableActions, OpenSql } from '../../hooks/database/useDatabaseTableActions';
import type { DatabaseDialogsState } from '../../hooks/database/useDatabaseDialogs';
import { buildSelectSql } from '../../utils/sqlDmlBuilder';
import { CodeModal } from './code/CodeModal';
import { CompareModal } from './compare/CompareModal';
import { DiagramModal } from './diagram/DiagramModal';
import { ImportModal } from './import/ImportModal';
import { StructureModal } from './structure/StructureModal';
import { TableSpecModal } from './spec/TableSpecModal';

interface DatabaseDialogsProps {
  dialogs: DatabaseDialogsState;
  connection: DatabaseConnectionConfig | null;
  connections: DatabaseConnectionConfig[];
  actions: DatabaseTableActions;
  openSql: OpenSql;
}

/** Diagrama, descrever objeto, comparar dados e estrutura, importar e código do banco. */
export const DatabaseDialogs: React.FC<DatabaseDialogsProps> = ({ dialogs, connection, connections, actions, openSql }) => {
  const { spec, comparing, structure, code, importing, diagram } = dialogs;
  const fromSpec = (action: (name: string) => void) => (name: string) => {
    dialogs.closeSpec();
    dialogs.closeCode();
    dialogs.closeDiagram();
    action(name);
  };

  return (
    <>
      {code && <CodeModal {...code} onOpenCode={(ref) => dialogs.openSpec(ref.name, ref.type, 'ddl')} onClose={dialogs.closeCode} />}

      {diagram && (
        <DiagramModal
          {...diagram}
          onOpenSql={(sql) => openSql(sql, false, { keepCurrent: true, connectionId: diagram.connection.id })}
          onViewData={fromSpec(actions.viewData)}
          onDescribe={(name) => dialogs.openSpec(name, 'TABLE')}
          onClose={dialogs.closeDiagram}
        />
      )}

      {/* Depois das janelas de código e do diagrama, para abrir por cima delas */}
      <TableSpecModal target={spec} connection={code?.connection ?? diagram?.connection ?? connection} onClose={dialogs.closeSpec} onSelectData={fromSpec(actions.viewData)} onInsertRecord={fromSpec(actions.insertRecord)} />

      {comparing && (
        <CompareModal
          {...comparing}
          connections={connections}
          onOpenSql={(connectionId, sql) => openSql(sql, false, { keepCurrent: true, connectionId })}
          onClose={dialogs.closeCompare}
        />
      )}

      {structure && (
        <StructureModal
          {...structure}
          connections={connections}
          onOpenSql={(connectionId, sql) => openSql(sql, false, { keepCurrent: true, connectionId })}
          onClose={dialogs.closeStructure}
        />
      )}

      {importing && (
        <ImportModal
          {...importing}
          onOpenSql={(sql) => openSql(sql, false, { keepCurrent: true, connectionId: importing.connection.id })}
          onViewData={() => openSql(buildSelectSql(importing.table, importing.connection.type), true, { connectionId: importing.connection.id })}
          onClose={dialogs.closeImport}
        />
      )}
    </>
  );
};
