import { TestRunnerType } from '../../shared/types';

export interface ParsedTestCounts {
  total: number;
  passed: number;
  failed: number;
  skipped: number;
  status: 'passed' | 'failed' | 'aborted' | 'no_tests';
  summaryMessage: string;
}

/** Resultado de uma contagem encontrada na saída. Só ignorados/pendentes não prova nada: nenhum teste rodou. */
function fromCounts(exitCode: number, counts: Pick<ParsedTestCounts, 'passed' | 'failed' | 'skipped'>, ok: string, broken: string): ParsedTestCounts {
  const { passed, failed, skipped } = counts;
  const total = passed + failed + skipped;
  if (exitCode === 0 && passed + failed === 0) {
    return { total, passed, failed, skipped, status: 'no_tests', summaryMessage: `Nenhum teste foi executado (${skipped} ignorados ou pendentes).` };
  }
  const isSuccess = exitCode === 0 && failed === 0;
  return { total, passed, failed, skipped, status: isSuccess ? 'passed' : 'failed', summaryMessage: isSuccess ? ok : broken };
}

/** Saída sem contagem de testes: com código 0 não há como dizer que passou; com erro, é falha da execução. */
function withoutCounts(tool: string, exitCode: number): ParsedTestCounts {
  if (exitCode === 0) {
    return {
      total: 0,
      passed: 0,
      failed: 0,
      skipped: 0,
      status: 'no_tests',
      summaryMessage: `O ${tool} terminou sem erro, mas a saída não mostra nenhum teste executado.`
    };
  }
  return { total: 1, passed: 0, failed: 1, skipped: 0, status: 'failed', summaryMessage: `Falha na execução do ${tool} (Código de saída ${exitCode}).` };
}

/**
 * Remove sequências de escape ANSI (cores, cursores) da saída de logs do terminal.
 */
export function stripAnsiCodes(text: string): string {
  if (!text) return '';
  // eslint-disable-next-line no-control-regex
  return text.replace(/[\u001b\x1b]\[[0-9;]*[a-zA-Z]/g, '').replace(/\[[0-9;]+m/g, '');
}

/**
 * Extrai métricas de testes Maven / Surefire / Failsafe.
 * O Surefire escreve uma linha por classe (com "Time elapsed") e outra com o total do módulo. Somar as duas dobraria a
 * contagem: valem os totais, um por módulo; sem nenhum total, valem as linhas por classe.
 */
export function parseMavenTestOutput(cleanText: string, exitCode: number): ParsedTestCounts {
  const lines = [...cleanText.matchAll(/Tests run:\s*(\d+),\s*Failures:\s*(\d+),\s*Errors:\s*(\d+),\s*Skipped:\s*(\d+)([^\r\n]*)/gi)];
  const totals = lines.filter((m) => !/Time elapsed/i.test(m[5]));
  let run = 0;
  let failed = 0;
  let skipped = 0;
  for (const m of totals.length > 0 ? totals : lines) {
    run += Number(m[1]);
    failed += Number(m[2]) + Number(m[3]);
    skipped += Number(m[4]);
  }
  if (run === 0) return withoutCounts('Maven', exitCode);
  const passed = Math.max(0, run - failed - skipped);
  return fromCounts(
    exitCode,
    { passed, failed, skipped },
    `${passed} testes Maven passaram com sucesso (${skipped} ignorados).`,
    `Falha em ${failed} testes Maven (${passed} passaram, ${skipped} ignorados).`
  );
}

/**
 * Extrai métricas de execução do Playwright (ex: "15 passed, 2 failed, 1 skipped (42s)").
 */
export function parsePlaywrightTestOutput(cleanText: string, exitCode: number): ParsedTestCounts {
  let passed = 0;
  let failed = 0;
  let skipped = 0;
  let found = false;

  // Procura por "X passed"
  const passedMatch = cleanText.match(/(\d+)\s+passed/i);
  if (passedMatch) {
    passed = parseInt(passedMatch[1], 10);
    found = true;
  }

  // Procura por "X failed"
  const failedMatch = cleanText.match(/(\d+)\s+failed/i);
  if (failedMatch) {
    failed = parseInt(failedMatch[1], 10);
    found = true;
  }

  // Procura por "X skipped"
  const skippedMatch = cleanText.match(/(\d+)\s+skipped/i);
  if (skippedMatch) {
    skipped = parseInt(skippedMatch[1], 10);
    found = true;
  }

  const total = passed + failed + skipped;

  if (!found || total === 0) return withoutCounts('Playwright', exitCode);
  return fromCounts(
    exitCode,
    { passed, failed, skipped },
    `${passed} cenários Playwright passaram com sucesso (${skipped} ignorados).`,
    `${failed} cenários Playwright falharam (${passed} passaram, ${skipped} ignorados).`
  );
}

/**
 * Extrai métricas de execução do Cypress (ex: "Passing: 12", "Failing: 2", "Pending: 1").
 * Cada arquivo de spec tem o próprio quadro "(Results)": a contagem é a soma de todos.
 */
export function parseCypressTestOutput(cleanText: string, exitCode: number): ParsedTestCounts {
  const sum = (label: string): number =>
    [...cleanText.matchAll(new RegExp(`(?:${label}):\\s*(\\d+)`, 'gi'))].reduce((acc, m) => acc + Number(m[1]), 0);
  const passed = sum('Passing');
  const failed = sum('Failing');
  const skipped = sum('Pending|Skipped');
  if (passed + failed + skipped === 0) return withoutCounts('Cypress', exitCode);
  return fromCounts(
    exitCode,
    { passed, failed, skipped },
    `${passed} testes Cypress concluídos com sucesso (${skipped} pendentes).`,
    `${failed} testes Cypress falharam (${passed} passaram).`
  );
}

/**
 * Extrai métricas de execução do Newman (Postman CLI).
 * Ex: "assertions  |  25  |  2" ou sumários de requisições.
 */
export function parseNewmanTestOutput(cleanText: string, exitCode: number): ParsedTestCounts {
  let total = 0;
  let failed = 0;
  let found = false;

  // Procura por tabela do newman: "assertions | total | failed"
  const assertionRowMatch = cleanText.match(/assertions\s*[│|]\s*(\d+)\s*[│|]\s*(\d+)/i);
  if (assertionRowMatch) {
    total = parseInt(assertionRowMatch[1], 10);
    failed = parseInt(assertionRowMatch[2], 10);
    found = true;
  } else {
    // Procura por "requests | total | failed"
    const reqMatch = cleanText.match(/requests\s*[│|]\s*(\d+)\s*[│|]\s*(\d+)/i);
    if (reqMatch) {
      total = parseInt(reqMatch[1], 10);
      failed = parseInt(reqMatch[2], 10);
      found = true;
    }
  }

  if (!found || total === 0) return withoutCounts('Newman', exitCode);
  const passed = Math.max(0, total - failed);
  return fromCounts(
    exitCode,
    { passed, failed, skipped: 0 },
    `${passed} asserções/requisições da coleção Newman passaram com sucesso.`,
    `${failed} falhas em asserções da coleção Newman (${passed} passaram).`
  );
}

/**
 * Parser unificado para qualquer saída de runner de testes.
 */
export function parseTestOutput(
  type: TestRunnerType,
  rawOutput: string,
  exitCode: number
): ParsedTestCounts {
  const clean = stripAnsiCodes(rawOutput);

  switch (type) {
    case 'maven':
      return parseMavenTestOutput(clean, exitCode);
    case 'playwright':
      return parsePlaywrightTestOutput(clean, exitCode);
    case 'cypress':
      return parseCypressTestOutput(clean, exitCode);
    case 'newman':
      return parseNewmanTestOutput(clean, exitCode);
    case 'custom':
    default: {
      // Tenta detectar padrões de Maven ou Playwright mesmo em comandos customizados
      if (/Tests run:\s*\d+/i.test(clean)) {
        return parseMavenTestOutput(clean, exitCode);
      }
      if (/\d+\s+passed/i.test(clean)) {
        return parsePlaywrightTestOutput(clean, exitCode);
      }
      const isSuccess = exitCode === 0;
      return {
        // O código de saída decide; sem contagem na saída, não inventa um teste
        total: isSuccess ? 0 : 1,
        passed: 0,
        failed: isSuccess ? 0 : 1,
        skipped: 0,
        status: isSuccess ? 'passed' : 'failed',
        summaryMessage: isSuccess
          ? 'Comando de teste customizado terminou sem erro (Código 0), sem contagem de testes na saída.'
          : `Comando de teste falhou com código de saída ${exitCode}.`
      };
    }
  }
}
