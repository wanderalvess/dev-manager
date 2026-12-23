import { useCallback, useEffect, useState } from 'react';
import type { TestCompleteRecent, TestCompleteResult } from '../../../../shared/testCompleteTypes';
import { showToast } from '../../components/ToastHost';
import { requestConfirm } from '../../components/ui/confirmService';
import { plural } from '../../../../shared/testCompleteText';
import { errorText } from '../../utils/issueRunView';

/** Comparações recentes: a lista é lida de novo sempre que a tela de escolha aparece. */
export function useTestCompleteRecents(onOpen: (result: TestCompleteResult) => void) {
  const [recents, setRecents] = useState<TestCompleteRecent[]>([]);
  const [openingId, setOpeningId] = useState<string | null>(null);

  const reload = useCallback(async () => {
    try {
      setRecents(await window.electronAPI.testCompleteListRecents());
    } catch (err) {
      showToast(`Não foi possível ler as comparações recentes. ${errorText(err)}`, 'error');
    }
  }, []);
  useEffect(() => void reload(), [reload]);

  const open = async (id: string) => {
    setOpeningId(id);
    try {
      const result = await window.electronAPI.testCompleteOpenRecent(id);
      if (result) return onOpen(result);
      showToast('Este resultado não está mais guardado. Analise os logs de novo.', 'error');
      await reload();
    } catch (err) {
      showToast(errorText(err), 'error');
    } finally {
      setOpeningId(null);
    }
  };

  const clear = async () => {
    const confirmed = await requestConfirm({
      title: 'Apagar as comparações recentes?',
      message: `${plural(recents.length, 'resultado guardado será apagado', 'resultados guardados serão apagados')} desta máquina, sem como desfazer.\nOs arquivos .mht e os relatórios exportados continuam onde estão.`,
      confirmLabel: 'Apagar todas',
      tone: 'danger'
    });
    if (!confirmed) return;
    try {
      await window.electronAPI.testCompleteClearRecents();
    } catch (err) {
      showToast(`Nem tudo foi apagado. ${errorText(err)}`, 'error');
    }
    await reload();
  };

  return { recents, openingId, open, clear };
}
