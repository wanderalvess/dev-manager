/**
 * Copia um texto. A Clipboard API pode ser negada (permissão, janela sem foco); nesse caso cai no copiar do navegador
 * via seleção de um textarea. Devolve se copiou, sem nunca lançar.
 */
export async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    try {
      const area = document.createElement('textarea');
      area.value = text;
      area.style.position = 'fixed';
      area.style.opacity = '0';
      document.body.appendChild(area);
      area.select();
      const ok = document.execCommand('copy');
      area.remove();
      return ok;
    } catch {
      return false;
    }
  }
}
