import React from 'react';
import type { TableImportState } from '../../../hooks/database/useTableImport';
import type { CsvDelimiter } from '../../../utils/import/csvFile';
import type { DecimalSeparator } from '../../../utils/import/importPlan';
import { ImportFilePicker } from './ImportFilePicker';

const SELECT = 'max-w-56 rounded-md border border-input bg-background px-2 py-1 text-xs text-foreground focus:outline-hidden focus:border-primary cursor-pointer';
const DELIMITERS: Array<[CsvDelimiter, string]> = [
  [';', 'Ponto e vírgula'],
  [',', 'Vírgula'],
  ['\t', 'Tabulação'],
  ['|', 'Barra vertical']
];

const Field: React.FC<{ label: string; children: React.ReactNode }> = ({ label, children }) => (
  <label className="flex items-center gap-1.5 text-xs text-muted-foreground">
    {label}
    {children}
  </label>
);

/** Como o arquivo foi lido. O Hub já sugere tudo; aqui só se corrige. */
export const ImportOptions: React.FC<{ state: TableImportState }> = ({ state }) => {
  const { file } = state;
  if (!file) return null;
  return (
    <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
      <span className="flex min-w-0 items-center gap-2">
        <strong className="truncate text-xs text-foreground" title={file.name}>{file.name}</strong>
        <ImportFilePicker compact isReading={state.isReading} onChoose={state.chooseFile} />
      </span>
      {file.kind === 'csv' ? (
        <Field label="Separador">
          <select value={file.delimiter} onChange={(e) => state.chooseDelimiter(e.target.value as CsvDelimiter)} className={SELECT}>
            {DELIMITERS.map(([value, label]) => (
              <option key={value} value={value}>{label}</option>
            ))}
          </select>
        </Field>
      ) : (
        file.xlsx.sheetNames.length > 1 && (
          <Field label="Aba">
            <select value={state.sheetIndex} onChange={(e) => state.chooseSheet(Number(e.target.value))} className={SELECT}>
              {file.xlsx.sheetNames.map((name, i) => (
                <option key={i} value={i}>{name}</option>
              ))}
            </select>
          </Field>
        )
      )}
      <Field label="Decimal">
        <select value={state.decimal} onChange={(e) => state.setDecimal(e.target.value as DecimalSeparator)} className={SELECT}>
          <option value=",">Vírgula (1.234,56)</option>
          <option value=".">Ponto (1,234.56)</option>
        </select>
      </Field>
      <label className="flex items-center gap-1.5 text-xs text-foreground cursor-pointer">
        <input type="checkbox" checked={state.firstRowIsHeader} onChange={(e) => state.setFirstRowIsHeader(e.target.checked)} className="accent-primary" />
        A primeira linha é o cabeçalho
      </label>
    </div>
  );
};
