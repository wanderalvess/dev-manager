import { useRef, useState } from 'react';
import type { JiraIssueVersionsResult } from '../../../../shared/types';

/** Busca pela issue pai (Jira) na aba Azure: as subtarefas e as versões citadas nelas. */
export function useJiraIssueSearch() {
  const [issueInput, setIssueInput] = useState('');
  const [result, setResult] = useState<JiraIssueVersionsResult | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  // Uma busca nova invalida a resposta da anterior que ainda não chegou
  const seq = useRef(0);

  const changeInput = (value: string) => {
    setIssueInput(value);
    seq.current += 1;
    setIsLoading(false);
    setResult(null);
  };

  const search = async () => {
    const input = issueInput.trim();
    if (!input) return;
    const mine = ++seq.current;
    setIsLoading(true);
    setResult(null);
    try {
      const res = await window.electronAPI.searchJiraIssueVersions(input);
      if (mine === seq.current) setResult(res);
    } catch (err: any) {
      if (mine === seq.current) {
        setResult({ success: false, configured: true, related: [], versions: [], message: err?.message || 'Erro inesperado ao consultar o Jira.' });
      }
    } finally {
      if (mine === seq.current) setIsLoading(false);
    }
  };

  return { issueInput, setIssueInput: changeInput, result, isLoading, search };
}
