import { useCallback, useEffect, useRef, useState } from 'react';
import type { TdnDoc } from '../../../../shared/tdnDoc';
import { requestConfirm } from '../../components/ui/confirmService';

/** Pedido vindo de outra tela; um objeto novo a cada clique, mesmo que a issue seja a mesma. */
export interface TdnDocRequest {
  issueKey: string;
}

/** Texto dos blocos como a pessoa edita; os rótulos viram uma linha só. */
export type TdnDraft = Pick<TdnDoc, 'issueKey' | 'url' | 'title' | 'situation' | 'solution'> & { labels: string };

/** Gera e guarda o rascunho do TDN. Pergunta antes de trocar um rascunho que a pessoa editou. */
export function useTdnDoc(request?: TdnDocRequest | null) {
  const [issueKey, setIssueKey] = useState('');
  const [draft, setDraft] = useState<TdnDraft | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [aiNotice, setAiNotice] = useState<{ text: string; missing: boolean } | null>(null);
  const edited = useRef(false);
  const busy = useRef(false);

  const generate = useCallback(async (key: string) => {
    if (!key.trim() || busy.current) return;
    busy.current = true;
    try {
      if (edited.current && !(await requestConfirm({ title: 'Descartar o que você editou?', message: 'Gerar de novo troca o texto atual pelo novo rascunho.', confirmLabel: 'Gerar de novo', tone: 'warning' }))) return;
      setIssueKey(key);
      setLoading(true);
      setError(null);
      const res = await window.electronAPI.tdnDocDraft(key.trim());
      if (!res.success) return setError(res.error);
      edited.current = false;
      setDraft({ ...res.doc, labels: res.doc.labels.join(', ') });
      setAiNotice(res.aiError ? { text: res.aiError, missing: Boolean(res.aiMissing) } : null);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      busy.current = false;
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (request) void generate(request.issueKey);
  }, [request, generate]);

  const edit = (patch: Partial<TdnDraft>) => {
    edited.current = true;
    setDraft((prev) => (prev ? { ...prev, ...patch } : prev));
  };

  return { issueKey, setIssueKey, draft, edit, loading, error, aiNotice, generate };
}
