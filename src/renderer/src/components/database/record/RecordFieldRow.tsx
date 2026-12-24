import React, { useState } from 'react';
import { Clock, Key, Search } from 'lucide-react';
import type { DatabaseConnectionConfig } from '../../../../../shared/types';
import type { RunLookup } from '../../../hooks/database/useRecordForm';
import { columnFamily } from '../../../../../shared/sqlLiteral';
import { fieldProblem, isRequiredColumn, type RecordColumn, type RecordField } from '../../../utils/recordForm';
import { RecordFkLookup } from './RecordFkLookup';

interface RecordFieldRowProps {
  column: RecordColumn;
  field: RecordField;
  connection: DatabaseConnectionConfig;
  isMissing: boolean;
  isChanged: boolean;
  onChange: (column: string, field: RecordField) => void;
  runLookup: RunLookup;
}

const NOW: Record<DatabaseConnectionConfig['type'], string> = { oracle: '=SYSDATE', postgres: '=CURRENT_TIMESTAMP', mysql: '=NOW()' };

const isLongText = (type: string) => /clob|text|json|xml|long/i.test(type) || Number(/\((\d+)/.exec(type)?.[1] ?? 0) > 200;

const TOOL = 'flex items-center gap-1 px-2 h-7 rounded-md border text-2xs font-semibold cursor-pointer transition-colors';
const TOOL_OFF = 'border-border bg-card text-muted-foreground hover:text-foreground hover:bg-muted';

/** Um campo do registro: nome, tipo e comentário da coluna à esquerda; valor e atalhos (agora, buscar, NULL) à direita. */
export const RecordFieldRow: React.FC<RecordFieldRowProps> = ({ column, field, connection, isMissing, isChanged, onChange, runLookup }) => {
  const [isLookupOpen, setIsLookupOpen] = useState(false);
  const family = columnFamily(column.type);
  const required = isRequiredColumn(column);
  const problem = fieldProblem(field, column);
  const inputId = `record-${column.name}`;

  if (family === 'binary') {
    return (
      <div className="grid sm:grid-cols-[minmax(0,15rem)_1fr] gap-x-4 px-4 py-2">
        <span className="font-mono text-xs font-semibold text-foreground truncate">{column.name}</span>
        <span className="text-xs text-muted-foreground">{column.type}: conteúdo binário não é gravado por aqui.</span>
      </div>
    );
  }

  const setText = (text: string) => onChange(column.name, { text, isNull: false });
  const placeholder = field.isNull
    ? 'NULL'
    : column.defaultValue
      ? `padrão: ${column.defaultValue.trim()}`
      : family === 'date' || family === 'timestamp'
        ? 'DD/MM/AAAA HH:MM'
        : '';
  const inputClass = `w-full rounded-md border bg-background px-2.5 py-1.5 font-mono text-xs text-foreground placeholder:text-muted-foreground/70 focus:outline-hidden focus:border-primary ${
    problem ? 'border-warning' : isMissing ? 'border-warning/60' : 'border-input'
  }`;

  return (
    <div className={`grid sm:grid-cols-[minmax(0,15rem)_1fr] gap-x-4 gap-y-1 px-4 py-2 ${isChanged ? 'bg-primary/5' : ''}`}>
      <div className="min-w-0 pt-1">
        <label htmlFor={inputId} className="flex items-center gap-1.5 text-xs font-mono font-semibold text-foreground">
          {column.isPrimaryKey && (
            <span title="Chave primária" className="shrink-0">
              <Key className="w-3 h-3 text-warning" />
            </span>
          )}
          <span className="truncate" title={column.name}>{column.name}</span>
          {required && <span className="font-sans font-normal text-2xs text-warning shrink-0">obrigatória</span>}
        </label>
        <p className="text-2xs text-muted-foreground truncate" title={column.comment ? `${column.type} · ${column.comment}` : column.type}>
          <span className="font-mono">{column.type}</span>
          {column.comment && ` · ${column.comment}`}
        </p>
      </div>

      <div className="min-w-0">
        <div className="flex items-start gap-1.5">
          {isLongText(column.type) ? (
            <textarea id={inputId} value={field.text} rows={field.text.length > 80 ? 4 : 1} placeholder={placeholder} spellCheck={false} onChange={(e) => setText(e.target.value)} className={`${inputClass} resize-y`} />
          ) : (
            <input id={inputId} type="text" value={field.text} placeholder={placeholder} spellCheck={false} autoComplete="off" onChange={(e) => setText(e.target.value)} className={inputClass} />
          )}
          {(family === 'date' || family === 'timestamp' || family === 'timestamptz') && (
            <button type="button" onClick={() => setText(NOW[connection.type])} title="Data e hora do banco no momento de gravar" className={`${TOOL} ${TOOL_OFF}`}>
              <Clock className="w-3 h-3" /> Agora
            </button>
          )}
          {column.fk && (
            <button type="button" onClick={() => setIsLookupOpen((v) => !v)} aria-expanded={isLookupOpen} title={`Escolher um valor que existe em ${column.fk.table}`} className={`${TOOL} ${isLookupOpen ? 'border-primary/40 bg-primary/10 text-primary' : TOOL_OFF}`}>
              <Search className="w-3 h-3" /> Buscar
            </button>
          )}
          {column.nullable !== false && (
            <button
              type="button"
              aria-pressed={field.isNull}
              aria-label={`Gravar NULL em ${column.name}`}
              onClick={() => onChange(column.name, { text: '', isNull: !field.isNull })}
              title="Gravar NULL nesta coluna"
              className={`${TOOL} font-mono ${field.isNull ? 'border-primary/40 bg-primary/10 text-primary' : TOOL_OFF}`}
            >
              NULL
            </button>
          )}
        </div>
        {problem && <p className="mt-1 text-2xs text-warning">{problem}</p>}
        {isLookupOpen && column.fk && (
          <RecordFkLookup
            table={column.fk.table}
            column={column.fk.column}
            connection={connection}
            runLookup={runLookup}
            onPick={(value) => {
              setText(value.startsWith('=') ? `=${value}` : value);
              setIsLookupOpen(false);
            }}
            onClose={() => setIsLookupOpen(false)}
          />
        )}
      </div>
    </div>
  );
};
