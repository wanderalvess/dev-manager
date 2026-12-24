function copyBySelection(text: string): boolean {
  try {
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.style.position = 'fixed';
    textarea.style.opacity = '0';
    textarea.style.pointerEvents = 'none';
    document.body.appendChild(textarea);
    textarea.focus();
    textarea.select();
    const successful = document.execCommand('copy');
    document.body.removeChild(textarea);
    return successful;
  } catch {
    return false;
  }
}

/**
 * Copia um texto e diz se copiou, sem nunca lançar. O `navigator.clipboard` depende de permissão (no Electron, ver
 * pagePermissions.ts) e não existe no modo web por http fora do localhost; nesses casos quem copia é a seleção.
 */
export async function copyText(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // Permissão negada: cai na seleção
  }
  return copyBySelection(text);
}
