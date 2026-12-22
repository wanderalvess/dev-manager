/** Marca na página que um diálogo do Windows (escolher pasta ou arquivo) está aberto. */
export const NATIVE_DIALOG_SELECTOR = '[data-native-dialog]';

/**
 * Abre um diálogo do Windows avisando a página. A sessão RDP é outra janela do Windows: um clique nela cobriria o
 * diálogo, com o Hub travado à espera dele. Com a marca, `useRdpStageLayout` esconde a sessão até o diálogo fechar.
 */
export async function withNativeDialog<T>(open: () => Promise<T>): Promise<T> {
  const marker = document.createElement('span');
  marker.hidden = true;
  marker.setAttribute('data-native-dialog', '');
  document.body.appendChild(marker);
  try {
    return await open();
  } finally {
    marker.remove();
  }
}
