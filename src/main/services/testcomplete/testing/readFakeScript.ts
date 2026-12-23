import type { TestCompleteScenarioSteps, TestCompleteStepAction, TestCompleteTable } from '../../../../shared/testCompleteStepTypes';
import { showUnknowns } from '../../../../shared/testCompleteUnknown';
import type { ScriptLibrary } from '../script/scriptEvaluator';
import { readScenarioSteps } from '../script/scriptInterpreter';
import { indexScriptUnit } from '../script/scriptUnit';

const missing = (file: string, sheet: string): TestCompleteTable => ({ file, sheet, columns: [], rows: [], problem: 'arquivo não encontrado' });

/** Lê o procedimento `Cenario` da unidade `Cenarios`, sem arquivos. `sheets`: linhas de cada aba, com os nomes das colunas na primeira. */
export function readFakeScript(units: Record<string, string>, sheets: Record<string, string[][]> = {}): TestCompleteScenarioSteps {
  const procedures = Object.entries(units).flatMap(([name, source]) => indexScriptUnit(`Script/${name}.sd`, source));
  const same = (a: string, b?: string) => a.toLowerCase() === b?.toLowerCase();
  const library: ScriptLibrary = {
    hasUnit: (unit) => procedures.some((p) => same(p.unit, unit)),
    find: (name, { unit, near }) => {
      const found = procedures.filter((p) => same(p.name, name));
      return found.find((p) => same(p.unit, unit ?? near)) ?? (unit ? null : (found[0] ?? null));
    },
    openSheet: (file, sheet) => {
      const [columns, ...rows] = sheets[sheet] ?? [];
      return columns ? { file, sheet, columns, rows, problem: null } : missing(file, sheet);
    },
    relativeFile: (file) => file
  };
  return readScenarioSteps(procedures.find((p) => p.name === 'Cenario')!, library);
}

/** Uma linha por ação, com as condições entre colchetes: mais fácil de comparar do que os objetos. */
export function describeActions(actions: readonly TestCompleteStepAction[]): string[] {
  return actions.map((action) => {
    const when = action.conditions.length > 0 ? ` [${action.conditions.join(' e ')}]` : '';
    const text = {
      keys: () => action.type === 'keys' && `tecla ${action.value} em ${action.target}`,
      click: () => action.type === 'click' && `clique em ${action.button ?? action.target}`,
      select: () => action.type === 'select' && `escolha ${action.value} em ${action.target}`,
      check: () => action.type === 'check' && `confira ${action.target}.${action.property} = ${action.value}`,
      message: () => action.type === 'message' && action.text
    }[action.type]();
    return showUnknowns(`${text}${when}`);
  });
}
