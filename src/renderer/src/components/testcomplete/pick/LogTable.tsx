import React from 'react';
import { AlertTriangle, Loader2, X } from 'lucide-react';
import type { LogRow } from '../../../hooks/testcomplete/useTestCompleteLogs';
import { formatStart } from '../../../../../shared/testCompleteText';
import { formatFileSize } from '../../../utils/testCompleteView';
import { IconButton } from '../../ui/IconButton';
import { TABLE_CLASS, TD_CLASS, TH_CLASS } from '../Section';

const Reading: React.FC<{ row: LogRow }> = ({ row }) => (
  <span className="inline-flex items-center gap-2 text-muted-foreground" role="status">
    <Loader2 className="w-3.5 h-3.5 animate-spin" />
    {row.progress > 0 ? `Lendo… ${Math.round(row.progress * 100)}%` : 'Na fila'}
  </span>
);

const Problem: React.FC<{ text: string }> = ({ text }) => (
  <span className="flex items-start gap-1.5 text-foreground">
    <AlertTriangle className="w-3.5 h-3.5 text-warning shrink-0 mt-px" />
    <span>{text}</span>
  </span>
);

export const LogTable: React.FC<{ rows: LogRow[]; onRemove: (filePath: string) => void }> = ({ rows, onRemove }) => (
  <div className="overflow-x-auto rounded-lg border border-border">
    <table className={TABLE_CLASS}>
      <thead className="bg-muted/60">
        <tr>
          {['Arquivo', 'Suíte', 'Início da execução', 'Máquina', 'Cenários', 'Tamanho'].map((title) => (
            <th key={title} scope="col" className={TH_CLASS}>{title}</th>
          ))}
          <th scope="col" className={TH_CLASS}><span className="sr-only">Remover</span></th>
        </tr>
      </thead>
      <tbody>
        {rows.map((row) => (
          <tr key={row.filePath} className="[&>td]:align-middle">
            <td className={`${TD_CLASS} font-medium text-foreground break-all`} title={row.filePath}>{row.fileName}</td>
            {row.check?.log ? (
              <>
                <td className={TD_CLASS}>{row.check.log.suite || '-'}</td>
                <td className={`${TD_CLASS} whitespace-nowrap`}>{formatStart(row.check.log.startedAt)}</td>
                <td className={TD_CLASS}>{row.check.log.machine || '-'}</td>
                <td className={TD_CLASS}>{row.check.log.scenarios.toLocaleString('pt-BR')}</td>
              </>
            ) : (
              <td className={TD_CLASS} colSpan={4}>
                {row.check ? <Problem text={row.check.problem ?? 'Não foi possível ler o arquivo.'} /> : <Reading row={row} />}
              </td>
            )}
            <td className={`${TD_CLASS} whitespace-nowrap`}>{row.check?.sizeBytes ? formatFileSize(row.check.sizeBytes) : '-'}</td>
            <td className={`${TD_CLASS} text-right`}>
              <IconButton label={`Remover ${row.fileName}`} size="sm" icon={<X className="w-3.5 h-3.5" />} onClick={() => onRemove(row.filePath)} />
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  </div>
);
