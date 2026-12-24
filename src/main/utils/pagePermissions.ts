/**
 * O que a janela principal pode pedir ao Chromium. Tudo fora desta lista é recusado (câmera, microfone, localização, LER a
 * área de transferência...).
 *
 * `clipboard-sanitized-write` é o `navigator.clipboard.writeText`: sem ele, todo botão "Copiar" da tela falha no aplicativo.
 *
 * No Electron <= 44, getDisplayMedia reporta 'media' (só no 45+ mudou para 'display-capture'); 'media' só passa sem áudio,
 * pois a fonte real é escolhida no main em setDisplayMediaRequestHandler.
 */
export function isPagePermissionAllowed(permission: string, mediaTypes?: ReadonlyArray<'video' | 'audio'>): boolean {
  if (permission === 'clipboard-sanitized-write' || permission === 'display-capture') return true;
  if (permission === 'media') {
    return !mediaTypes || mediaTypes.length === 0 || (mediaTypes.includes('video') && !mediaTypes.includes('audio'));
  }
  return false;
}
