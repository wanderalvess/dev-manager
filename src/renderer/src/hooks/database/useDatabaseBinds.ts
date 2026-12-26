import React, { useRef, useState } from 'react';
import {
  extractSqlVariables,
  applyVariables,
  substituteBindVariables,
  loadBindCache,
  saveBindCache,
  BindInputState,
  type PreparedStatement
} from '../../utils/sqlBinds';

interface UseDatabaseBindsParams {
  sql: string;
  setSql: React.Dispatch<React.SetStateAction<string>>;
  /** Executa o texto do editor quando a janela foi aberta pelo botão, e não por uma execução. */
  onExecute: (statement: PreparedStatement) => void;
}

interface PendingRun {
  /** O trecho do editor que a janela representa. */
  text: string;
  statements: string[];
  run: (prepared: PreparedStatement[]) => void;
}

function buildInitialInputs(cleanSql: string): BindInputState[] {
  const detailed = extractSqlVariables(cleanSql);
  const cache = loadBindCache();
  return detailed.map((item) => ({
    name: item.name,
    prefix: item.prefix,
    raw: item.raw,
    value: cache[item.name] ?? '',
    type: 'auto'
  }));
}

/** Modal de variáveis de bind (:PARAM, &VAR, @VAR, ${VAR}) e seus fluxos de execução/substituição. */
export function useDatabaseBinds({ sql, setSql, onExecute }: UseDatabaseBindsParams) {
  const [isBindModalOpen, setIsBindModalOpen] = useState<boolean>(false);
  const [bindInputs, setBindInputs] = useState<BindInputState[]>([]);
  const pending = useRef<PendingRun | null>(null);

  const open = (next: PendingRun) => {
    pending.current = next;
    setBindInputs(buildInitialInputs(next.text));
    setIsBindModalOpen(true);
  };

  /**
   * Abre a janela se houver variáveis; true quando a execução deve aguardar a pessoa. Num script, cada variável é pedida
   * uma vez só e cada comando recebe as suas.
   */
  const promptIfHasVariables = (text: string, statements: string[], run: PendingRun['run']): boolean => {
    if (extractSqlVariables(text).length === 0) return false;
    open({ text, statements, run });
    return true;
  };

  const handleOpenBindModalManually = () => {
    const cleanSql = sql.trim().replace(/;+\s*$/, '');
    open({ text: cleanSql, statements: [cleanSql], run: ([statement]) => onExecute(statement) });
  };

  const rememberValues = () => saveBindCache(Object.fromEntries(bindInputs.filter((i) => i.value).map((i) => [i.name, i.value])));

  const handleConfirmExecuteBinds = (e?: React.FormEvent) => {
    e?.preventDefault();
    rememberValues();
    setIsBindModalOpen(false);
    const next = pending.current;
    if (next) next.run(next.statements.map((s) => applyVariables(s, bindInputs)));
  };

  /** Escreve os valores no editor, só no trecho que a janela representa: o resto do texto fica como está. */
  const handleSubstituteBindsInline = () => {
    rememberValues();
    const text = pending.current?.text ?? sql;
    const replaced = substituteBindVariables(text, Object.fromEntries(bindInputs.map((i) => [i.name, { value: i.value, type: i.type }])));
    setSql((current) => (current.includes(text) ? current.replace(text, () => replaced) : replaced));
    setIsBindModalOpen(false);
  };

  return {
    isBindModalOpen,
    setIsBindModalOpen,
    bindInputs,
    setBindInputs,
    promptIfHasVariables,
    handleOpenBindModalManually,
    handleConfirmExecuteBinds,
    handleSubstituteBindsInline
  };
}
