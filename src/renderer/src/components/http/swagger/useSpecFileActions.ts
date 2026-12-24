import { api } from '../../../services/apiBridge';
import { showToast } from '../../ToastHost';
import { requestConfirm } from '../../ui/confirmService';
import { convertSpecText } from '../../../utils/swagger/specParse';
import { EXAMPLE_SPEC } from '../../../hooks/http/useSpecDocument';
import type { SpecFormat } from '../../../utils/swagger/specTypes';
import type { SpecEnvironment } from './SpecPreview';

const MAX_SPEC_BYTES = 5 * 1024 * 1024;

interface SpecFileActionsOptions {
  text: string;
  format: SpecFormat;
  setText: (text: string) => void;
  environment: SpecEnvironment;
  /** Outro documento entrou no editor (não vale para o que é digitado nem para a conversão). */
  onReplaced: () => void;
}

export function useSpecFileActions({ text, format, setText, environment, onReplaced }: SpecFileActionsOptions) {
  const replace = async (next: string) => {
    if (text.trim() && text !== EXAMPLE_SPEC && text !== next) {
      const confirmed = await requestConfirm({
        title: 'Substituir o documento?',
        message: 'O texto que está no editor será trocado. Ctrl+Z no editor desfaz.',
        tone: 'warning'
      });
      if (!confirmed) return false;
    }
    setText(next);
    onReplaced();
    return true;
  };

  const openFile = async (file: File) => {
    if (file.size > MAX_SPEC_BYTES) {
      showToast('Arquivo maior que 5 MB.', 'error');
      return;
    }
    await replace(await file.text());
  };

  const importUrl = async (url: string): Promise<boolean> => {
    try {
      const response = await api.httpExecute({
        request: { id: 'swagger-import', name: 'Importar especificação', method: 'GET', url, params: [], headers: [], body: { mode: 'none' }, auth: { type: 'none' } },
        environmentVariables: environment.variables
      });
      if (response.error || response.status < 200 || response.status >= 300) {
        showToast(response.error || `O servidor respondeu ${response.status} ${response.statusText}.`, 'error');
        return false;
      }
      if (response.sizeBytes > MAX_SPEC_BYTES) {
        showToast('Documento maior que 5 MB.', 'error');
        return false;
      }
      return await replace(response.body);
    } catch (error: any) {
      showToast(error?.message || 'Não foi possível importar a URL.', 'error');
      return false;
    }
  };

  const download = () => {
    const link = document.createElement('a');
    link.href = URL.createObjectURL(new Blob([text], { type: 'text/plain;charset=utf-8' }));
    link.download = format === 'json' ? 'openapi.json' : 'openapi.yaml';
    link.click();
    URL.revokeObjectURL(link.href);
  };

  const convert = () => {
    try {
      setText(convertSpecText(text, format === 'json' ? 'yaml' : 'json'));
    } catch (error: any) {
      showToast(error?.message || 'Corrija os erros antes de converter.', 'error');
    }
  };

  return { openFile, importUrl, download, convert, loadExample: () => void replace(EXAMPLE_SPEC) };
}
