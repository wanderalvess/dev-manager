import type { AppSettings } from '../../../shared/types';
import { showToast } from '../components/ToastHost';
import { ipcErrorText } from './ipcErrorText';

/**
 * Grava nas configurações e devolve se deu certo; em falha avisa com o motivo.
 * Quem chama só muda a tela depois do `true`: mostrar o que não foi gravado some no próximo início.
 */
export async function saveSettingsOrWarn(patch: Partial<AppSettings>, failure: string): Promise<boolean> {
  try {
    await window.electronAPI?.saveSettings?.(patch);
    return true;
  } catch (err) {
    showToast(`${failure} ${ipcErrorText(err)}`, 'error');
    return false;
  }
}
