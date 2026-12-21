import { useRef, useState } from 'react';
import type { ZephyrIssueCases } from '../../../../shared/zephyrIssueCases';

const errorText = (err: unknown): string =>
  err instanceof Error ? err.message.replace(/^Error invoking remote method '[^']+': (Error: )?/, '') : String(err);

/**
 * Casos do Zephyr vinculados à issue do Jira digitada. É um complemento da busca da issue: quem não usa o Zephyr
 * (não configurado) ou tem uma issue sem caso vinculado não vê erro nem aviso; qualquer outra falha vira uma nota discreta.
 */
export function useZephyrIssueCases(fetchIssueCases: (issueKey: string) => Promise<ZephyrIssueCases>) {
  const [found, setFound] = useState<ZephyrIssueCases | null>(null);
  const [selected, setSelected] = useState<string[]>([]);
  const [note, setNote] = useState<string | null>(null);
  // A busca é assíncrona: se o QA digita outra issue (ou limpa o campo) antes da resposta, a resposta velha é descartada.
  const latest = useRef(0);

  const clear = () => {
    latest.current++;
    setFound(null);
    setSelected([]);
    setNote(null);
  };

  const load = async (issueKey: string) => {
    // Sair do campo de novo, sem mudar a issue, não repete a chamada ao Zephyr.
    if (found?.issueKey === issueKey) return;
    clear();
    const mine = latest.current;
    try {
      const result = await fetchIssueCases(issueKey);
      if (mine === latest.current && result.cases.length > 0) setFound(result);
    } catch (err) {
      const text = errorText(err);
      if (mine === latest.current && !/não configurado/i.test(text)) setNote(`Casos do Zephyr: ${text}`);
    }
  };

  return { found, selected, setSelected, note, load, clear };
}
