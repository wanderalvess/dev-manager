import React, { useRef, useState } from 'react';
import { showToast } from '../../components/ToastHost';
import { requestConfirm, showNotice } from '../../components/ui/confirmService';

interface ImportResult {
  success?: boolean;
  error?: string;
  warnings?: string[];
}

/**
 * Exportar (sem segredos ou completo) e importar as configurações em JSON. A importação já grava no disco
 * (ConfigService), então depois dela a tela só precisa recarregar.
 */
export function useSettingsImportExport(reload: () => Promise<unknown>, hasPendingChanges: boolean, onSettingsSaved?: () => void) {
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const showStatus = (message: string, ms: number) => {
    setStatusMessage(message);
    window.setTimeout(() => setStatusMessage(null), ms);
  };

  const handleExportSettings = async (sanitizePasswords: boolean) => {
    try {
      if (!window.electronAPI?.exportSettings) return;
      const json = await window.electronAPI.exportSettings(sanitizePasswords);
      const url = URL.createObjectURL(new Blob([json], { type: 'application/json' }));
      const a = document.createElement('a');
      a.href = url;
      a.download = `dev-manager-settings-${sanitizePasswords ? 'seguro' : 'completo'}.json`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      showStatus(
        sanitizePasswords ? 'Configurações exportadas, sem senhas, tokens nem chaves.' : 'Configurações exportadas com todas as senhas. Guarde o arquivo em lugar seguro.',
        3500
      );
    } catch (err) {
      showToast(`Falha ao exportar configurações: ${err instanceof Error ? err.message : err}`, 'error');
    }
  };

  const importFile = async (file: File) => {
    const confirmed = await requestConfirm({
      title: `Importar "${file.name}"?`,
      message: `O que vier no arquivo substitui o que está aqui (caminhos, portas, perfis, conexões e motores de IA) e já fica gravado.${
        hasPendingChanges ? '\n\nAs alterações que você ainda não salvou serão perdidas.' : ''
      }`,
      confirmLabel: 'Importar',
      tone: 'warning'
    });
    if (!confirmed || !window.electronAPI?.importSettings) return;
    const res = (await window.electronAPI.importSettings(await file.text())) as ImportResult;
    if (res && res.success === false) throw new Error(res.error || 'Falha ao validar arquivo JSON');
    await reload();
    onSettingsSaved?.();
    if (res?.warnings?.length) {
      void showNotice({
        title: 'Configurações importadas, mas com atenção',
        message: `${res.warnings.join('\n')}\n\nRevise esses perfis antes de executá-los: eles rodam comandos no seu computador.`
      });
    }
    showStatus('Configurações importadas.', 4000);
  };

  const handleImportFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const input = e.target;
    const file = input.files?.[0];
    // Limpa já: escolher o mesmo arquivo de novo (depois de cancelar) precisa disparar o onChange
    input.value = '';
    if (!file) return;
    try {
      await importFile(file);
    } catch (err) {
      showToast(`Erro ao importar arquivo de configurações: ${err instanceof Error ? err.message : err}`, 'error');
    }
  };

  return { statusMessage, fileInputRef, handleExportSettings, handleImportFileChange };
}
