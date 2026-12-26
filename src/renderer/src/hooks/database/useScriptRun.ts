import { useRef, useState } from 'react';
import type { QueryResult } from '../../../../shared/types';
import { failedResult } from '../../utils/dbPageTypes';
import { releaseOldRows, stepToShow, type ScriptStep } from '../../utils/scriptSteps';

interface UseScriptRunParams {
  execute: (sql: string, maxRows: number, binds?: Record<string, any>) => Promise<QueryResult>;
  setIsExecuting: (value: boolean) => void;
  /** Leva o resultado de um comando para a grade. */
  onShow: (step: ScriptStep) => void;
}

/** Um script de milhares de INSERTs não pode redesenhar a lista a cada comando. */
const REFRESH_MS = 120;

/** Execução de vários comandos em sequência, guardando o resultado de cada um para a pessoa abrir depois. */
export function useScriptRun({ execute, setIsExecuting, onShow }: UseScriptRunParams) {
  const [steps, setSteps] = useState<ScriptStep[] | null>(null);
  const [selected, setSelected] = useState(0);
  // O estado só muda no próximo desenho: quem repete ou escolhe um comando precisa da lista como está agora
  const latest = useRef<ScriptStep[] | null>(null);
  const isStopped = useRef(false);
  const redraw = useRef<number | null>(null);

  const publish = (list: ScriptStep[] | null) => {
    if (redraw.current !== null) window.clearTimeout(redraw.current);
    redraw.current = null;
    latest.current = list;
    setSteps(list);
  };

  /** Junta as mudanças próximas num desenho só, mas sempre desenha a última: um comando demorado precisa aparecer em execução. */
  const publishSoon = (list: ScriptStep[]) => {
    latest.current = list;
    redraw.current ??= window.setTimeout(() => {
      redraw.current = null;
      setSteps(latest.current);
    }, REFRESH_MS);
  };

  const runOne = (step: ScriptStep, maxRows: number) =>
    execute(step.sql, maxRows, Object.keys(step.binds).length > 0 ? step.binds : undefined).catch((err) => failedResult(err, 'Erro inesperado ao executar o comando.'));

  const show = (list: ScriptStep[], index: number) => {
    setSelected(index);
    onShow(list[index]);
  };

  /** Roda a partir de `from` e para no primeiro erro ou quando a pessoa cancela. Devolve como cada comando ficou. */
  const run = async (initial: ScriptStep[], from: number, maxRows: number): Promise<ScriptStep[]> => {
    let list = initial.map((s, i): ScriptStep => (i < from ? s : { ...s, status: 'waiting', result: null, isReleased: false }));
    isStopped.current = false;
    publish(list);
    const put = (index: number, change: Partial<ScriptStep>) => {
      list = list.map((s, i) => (i === index ? { ...s, ...change } : s));
      publishSoon(list);
    };
    setIsExecuting(true);
    try {
      for (let i = from; i < list.length; i++) {
        put(i, { status: 'running' });
        const result = await runOne(list[i], maxRows);
        put(i, { status: result.success ? 'ok' : 'error', result });
        list = releaseOldRows(list);
        if (!result.success || isStopped.current) {
          list = list.map((s, n) => (n > i ? { ...s, status: 'skipped' } : s));
          break;
        }
      }
    } finally {
      setIsExecuting(false);
    }
    publish(list);
    show(list, stepToShow(list, from));
    return list;
  };

  /** Repete só a consulta de um comando (mais linhas, ou linhas que saíram da memória), sem rodar o resto do script. */
  const reload = async (index: number, maxRows: number): Promise<void> => {
    const list = latest.current;
    if (!list?.[index]) return;
    setSelected(index);
    setIsExecuting(true);
    const result = await runOne(list[index], maxRows).finally(() => setIsExecuting(false));
    const next = releaseOldRows(list.map((s, i): ScriptStep => (i === index ? { ...s, result, status: result.success ? 'ok' : 'error', isReleased: false } : s)));
    publish(next);
    show(next, index);
  };

  /** Cancelar pode cair entre dois comandos curtos, quando não há nada no banco para interromper. */
  const stop = () => {
    isStopped.current = true;
  };

  const select = (index: number, maxRows: number) => {
    const list = latest.current;
    if (!list?.[index]?.result) return;
    if (list[index].isReleased) void reload(index, maxRows);
    else show(list, index);
  };

  return { steps, selected, run, reload, select, clear: () => publish(null), stop };
}

export type ScriptRun = ReturnType<typeof useScriptRun>;
