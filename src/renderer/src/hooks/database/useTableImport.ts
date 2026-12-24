import { useEffect, useMemo, useRef, useState } from 'react';
import type { DatabaseConnectionConfig, TableColumnInfo } from '../../../../shared/types';
import type { CsvDelimiter } from '../../utils/import/csvFile';
import { openImportFile, readImportSheet, type ImportFile } from '../../utils/import/importFile';
import { autoTargets, buildImportPlan, columnsOutside, detectDecimal, withTarget, type DecimalSeparator, type ImportTargets } from '../../utils/import/importPlan';
import { MAX_IMPORT_ROWS, sheetTable, type Sheet } from '../../utils/import/sheet';
import { fieldProblem } from '../../utils/recordForm';
import { literalContextFor } from '../../utils/sqlRowScript';
import { useTableStructure } from './useTableStructure';

export type TableImportState = ReturnType<typeof useTableImport>;

const messageOf = (err: unknown): string => (err instanceof Error ? err.message : String(err));
const NO_TARGETS: ImportTargets = [];

/** Arquivo escolhido, ligação das colunas e a conferência. Nada aqui grava no banco. */
export function useTableImport(connection: DatabaseConnectionConfig, table: string, known?: TableColumnInfo[]) {
  const { columns, isLoading, loadError, isComplete } = useTableStructure(connection, table, known);
  const [file, setFile] = useState<ImportFile | null>(null);
  const [sheet, setSheet] = useState<Sheet | null>(null);
  const [sheetIndex, setSheetIndex] = useState(0);
  const [isReading, setIsReading] = useState(false);
  const [fileError, setFileError] = useState<string | null>(null);
  const [firstRowIsHeader, setFirstRowIsHeader] = useState(true);
  // Escolhas da pessoa: null enquanto vale o que o Hub sugeriu
  const [chosenDecimal, setDecimal] = useState<DecimalSeparator | null>(null);
  const [chosenTargets, setChosenTargets] = useState<ImportTargets | null>(null);
  const [fixed, setFixed] = useState<Record<string, string>>({});
  const ctx = useMemo(() => literalContextFor(connection.type), [connection.type]);

  // Uma leitura demorada não pode sobrescrever a escolha feita depois dela
  const reading = useRef(0);
  useEffect(() => () => void reading.current++, []);

  const read = async (load: () => Promise<{ file: ImportFile; index: number }>, isNewFile: boolean) => {
    const id = ++reading.current;
    setIsReading(true);
    setFileError(null);
    try {
      const { file: next, index } = await load();
      const nextSheet = await readImportSheet(next, index);
      if (id !== reading.current) return;
      const headers = sheetTable(nextSheet, firstRowIsHeader).headers;
      // O mesmo arquivo corrigido e escolhido de novo mantém a ligação já feita
      const sameHeaders = sheet !== null && headers.join('\n') === sheetTable(sheet, firstRowIsHeader).headers.join('\n');
      if (!sameHeaders) {
        setChosenTargets(null);
        if (isNewFile) setDecimal(null);
      }
      setFile(next);
      setSheet(nextSheet);
      setSheetIndex(index);
    } catch (err) {
      if (id === reading.current) setFileError(messageOf(err));
    } finally {
      if (id === reading.current) setIsReading(false);
    }
  };

  const chooseFile = (picked: File) =>
    read(async () => ({ file: await openImportFile(picked.name, new Uint8Array(await picked.arrayBuffer())), index: 0 }), true);
  const chooseSheet = (index: number) => file && read(async () => ({ file, index }), false);
  const chooseDelimiter = (delimiter: CsvDelimiter) => file?.kind === 'csv' && read(async () => ({ file: { ...file, delimiter }, index: 0 }), false);

  const data = useMemo(() => (sheet ? sheetTable(sheet, firstRowIsHeader) : null), [sheet, firstRowIsHeader]);
  const suggestedDecimal = useMemo(() => (data ? detectDecimal(data.rows, file?.kind === 'csv' ? file.delimiter : null) : ','), [data, file]);
  const decimal = chosenDecimal ?? suggestedDecimal;
  const targets = useMemo(
    () => chosenTargets ?? (data ? autoTargets(data.headers, columns, firstRowIsHeader) : NO_TARGETS),
    [chosenTargets, data, columns, firstRowIsHeader]
  );
  const tooManyRows = (data?.rows.length ?? 0) > MAX_IMPORT_ROWS;
  const plan = useMemo(
    () => (data && !tooManyRows ? buildImportPlan({ table: data, targets, fixed, columns, decimal, ctx }) : null),
    [data, tooManyRows, targets, fixed, columns, decimal, ctx]
  );

  const outside = useMemo(() => columnsOutside(columns, targets), [columns, targets]);
  const fixedProblems = Object.fromEntries(
    outside.flatMap((c) => {
      const problem = fieldProblem({ text: fixed[c.name] ?? '', isNull: false }, c);
      return problem ? [[c.name, problem]] : [];
    })
  );
  const mappedCount = targets.filter((t) => t !== null).length;
  // Sem os comentários e os valores padrão, a ligação ainda pode mudar
  const isReady = isComplete && !!plan && plan.rows.length > 0 && mappedCount > 0 && plan.problemCount === 0 && Object.keys(fixedProblems).length === 0;

  return {
    columns, isLoading, loadError, isComplete, ctx,
    file, fileError, isReading, sheetIndex, chooseFile, chooseSheet, chooseDelimiter,
    data, tooManyRows,
    firstRowIsHeader,
    setFirstRowIsHeader: (value: boolean) => {
      setFirstRowIsHeader(value);
      setChosenTargets(null);
    },
    decimal, setDecimal,
    targets, mappedCount,
    setTarget: (index: number, column: string | null) => setChosenTargets(withTarget(targets, index, column)),
    outside, fixed, fixedProblems,
    setFixed: (column: string, text: string) => setFixed((prev) => ({ ...prev, [column]: text })),
    plan, isReady
  };
}
