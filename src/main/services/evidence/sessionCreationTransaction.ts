export function runSessionCreationTransaction<T>(create: () => T, rollback: () => void): T {
  try {
    return create();
  } catch (error) {
    try {
      rollback();
    } catch (cleanupError) {
      const originalMessage = error instanceof Error ? error.message : String(error);
      const cleanupMessage = cleanupError instanceof Error ? cleanupError.message : String(cleanupError);
      throw new Error(`${originalMessage} Não foi possível remover a sessão incompleta: ${cleanupMessage}`);
    }
    throw error;
  }
}
