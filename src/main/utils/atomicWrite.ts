import fs from 'fs';

/** No Windows o rename é recusado enquanto outro processo (MCP, antivírus) está com o destino aberto; passa em instantes. */
const BUSY_CODES = new Set(['EPERM', 'EACCES', 'EBUSY']);
const RETRY_WAITS_MS = [10, 20, 40, 80, 150, 200, 250, 250];

const isBusy = (err: unknown): boolean => BUSY_CODES.has((err as NodeJS.ErrnoException)?.code ?? '');

/** Texto da falha para a tela: o código do Windows sozinho não diz o que fazer. */
export function describeWriteError(err: unknown): string {
  if (isBusy(err)) return 'Outro programa está usando o arquivo, ou ele está protegido contra gravação. Espere alguns segundos e tente de novo.';
  return err instanceof Error ? err.message : String(err);
}

function sleepSync(ms: number): void {
  Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms);
}

export function renameWithRetrySync(from: string, to: string, waits: readonly number[] = RETRY_WAITS_MS): void {
  for (let attempt = 0; ; attempt++) {
    try {
      fs.renameSync(from, to);
      return;
    } catch (err) {
      if (!isBusy(err) || attempt >= waits.length) throw err;
      sleepSync(waits[attempt]);
    }
  }
}

/**
 * Grava num temporário e renomeia: uma queda no meio da escrita não deixa o arquivo truncado.
 * O PID no nome evita que o app desktop e o servidor web usem o mesmo temporário ao mesmo tempo.
 */
export function writeFileAtomicSync(file: string, text: string): void {
  const tmp = `${file}.${process.pid}.tmp`;
  try {
    fs.writeFileSync(tmp, text, 'utf-8');
    renameWithRetrySync(tmp, file);
  } catch (err) {
    fs.rmSync(tmp, { force: true });
    throw err;
  }
}

/** Gravação dos dados da pessoa: a mesma troca segura, com a falha explicada para a tela. `what` completa "Não foi possível gravar…". */
export function writeUserFileSync(file: string, text: string, what: string): void {
  try {
    writeFileAtomicSync(file, text);
  } catch (err) {
    throw new Error(`Não foi possível gravar ${what}. ${describeWriteError(err)}`, { cause: err });
  }
}
