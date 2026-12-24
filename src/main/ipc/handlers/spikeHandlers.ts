import { ipcMain, shell } from 'electron';
import { isValidSessionId } from '../../../shared/evidenceTypes';
import type { SpikeCreateInput } from '../../../shared/spikeView';
import type { EvidenceService } from '../../services/EvidenceService';

const requireId = (id: unknown): string => {
  if (!isValidSessionId(id)) throw new Error('Sessão inválida.');
  return id;
};

/** Canais do documento de Spike. Usa a mesma instância do serviço de Evidências, que é dona das sessões. */
export function registerSpikeHandlers(service: EvidenceService): void {
  ipcMain.handle('spike:list', () => service.spike.list());
  ipcMain.handle('spike:get', (_, id: unknown) => service.spike.get(requireId(id)));
  ipcMain.handle('spike:create', (_, input: unknown) => service.spike.create((input ?? {}) as SpikeCreateInput));
  ipcMain.handle('spike:update', (_, id: unknown, patch: unknown) => service.spike.update(requireId(id), patch));
  ipcMain.handle('spike:delete', (_, id: unknown) => service.spike.remove(requireId(id)));
  ipcMain.handle('spike:report', (_, id: unknown, withPdf: unknown) => service.spike.report(requireId(id), withPdf === true));
  ipcMain.handle('spike:preview-jira', (_, id: unknown, mode: unknown) => service.spike.previewPublication(requireId(id), mode));
  // A confirmação é da tela: ela só chama este canal depois de mostrar a prévia e a pessoa confirmar.
  ipcMain.handle('spike:publish-jira', (_, id: unknown, input: unknown) => service.spike.publish(requireId(id), (input ?? {}) as { mode?: unknown; comment?: unknown }));
  ipcMain.handle('spike:open-file', async (_, id: unknown, ext: unknown) => (await shell.openPath(service.spike.reportFile(requireId(id), ext === 'pdf' ? 'pdf' : 'html'))) === '');
}
