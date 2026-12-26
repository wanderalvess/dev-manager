import React from 'react';
import { getCellKind } from '../../../utils/resultsGridUtils';
import type { ResultsGridDataType } from '../../../utils/resultsGridUtils';

interface ResultsGridCellContentProps {
  value: any;
  dataType: ResultsGridDataType;
  /** O valor como texto de tela (ver `gridCellText`). */
  text: string;
}

export const ResultsGridCellContent: React.FC<ResultsGridCellContentProps> = ({ value, dataType, text }) => {
  const kind = getCellKind(value, dataType);

  switch (kind) {
    case 'null':
      return (
        <span className="inline-flex items-center px-1.5 py-0.5 rounded text-2xs font-mono select-none bg-slate-200/70 dark:bg-slate-800 text-slate-500 dark:text-slate-400 italic border border-slate-300/70 dark:border-slate-700/70">
          [NULL]
        </span>
      );
    case 'number':
      return <span className="text-info font-mono font-medium">{text}</span>;
    case 'date':
      return <span className="text-primary font-mono font-medium">{text}</span>;
    case 'boolean':
      return <span className="text-warning font-mono font-semibold">{text}</span>;
    case 'object':
      return <span className="text-success font-mono text-2xs">{text}</span>;
    default:
      return <span className="text-slate-800 dark:text-slate-100 font-mono">{text}</span>;
  }
};
