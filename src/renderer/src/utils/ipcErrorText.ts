/** O Electron embrulha o erro do processo principal em "Error invoking remote method…": devolve só a mensagem. */
export const ipcErrorText = (err: unknown): string =>
  (err instanceof Error ? err.message : String(err)).replace(/^Error invoking remote method '[^']+': (?:Error: )?/, '');
