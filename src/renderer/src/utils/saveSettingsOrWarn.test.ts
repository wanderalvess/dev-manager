import { afterEach, describe, expect, it, vi } from 'vitest';
import { showToast } from '../components/ToastHost';
import { saveSettingsOrWarn } from './saveSettingsOrWarn';

vi.mock('../components/ToastHost', () => ({ showToast: vi.fn() }));

afterEach(() => {
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});

describe('saveSettingsOrWarn', () => {
  it('grava o trecho pedido e não avisa nada', async () => {
    const saveSettings = vi.fn(async () => ({}));
    vi.stubGlobal('window', { electronAPI: { saveSettings } });
    expect(await saveSettingsOrWarn({ mappedPrograms: [] }, 'Falhou.')).toBe(true);
    expect(saveSettings).toHaveBeenCalledWith({ mappedPrograms: [] });
    expect(showToast).not.toHaveBeenCalled();
  });

  it('devolve false e mostra o motivo sem o embrulho do Electron', async () => {
    const saveSettings = vi.fn(async () => {
      throw new Error("Error invoking remote method 'settings:save': Error: Outro programa está usando o arquivo.");
    });
    vi.stubGlobal('window', { electronAPI: { saveSettings } });
    expect(await saveSettingsOrWarn({}, 'A consulta não foi salva.')).toBe(false);
    expect(showToast).toHaveBeenCalledWith('A consulta não foi salva. Outro programa está usando o arquivo.', 'error');
  });
});
