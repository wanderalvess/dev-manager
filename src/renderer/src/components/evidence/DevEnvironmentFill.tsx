import React, { useEffect, useState } from 'react';
import { RefreshCw } from 'lucide-react';
import type { GitProjectInfo } from '../../../../shared/types';

const SELECT = 'h-9 px-2 border border-input rounded-[10px] bg-card text-xs text-foreground focus:outline-hidden focus:ring-2 focus:ring-ring min-w-0 flex-1';
const BTN =
  'h-9 px-3 border border-border rounded-[10px] bg-card hover:bg-muted text-xs font-medium text-foreground flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed shrink-0';
const LAST_PROJECT = 'evidence.devProject';

/**
 * Preenche o Ambiente com o que o Hub já sabe: projeto git escolhido (branch, último commit, alterações pendentes),
 * conexões de banco e se o Karaf está no ar. O projeto escolhido fica lembrado para a próxima evidência.
 */
export const DevEnvironmentFill: React.FC<{
  listProjects: () => Promise<GitProjectInfo[]>;
  devEnvironment: (projectPath?: string) => Promise<{ text: string }>;
  onFill: (text: string) => void;
}> = ({ listProjects, devEnvironment, onFill }) => {
  const [projects, setProjects] = useState<GitProjectInfo[] | null>(null);
  const [project, setProject] = useState(() => localStorage.getItem(LAST_PROJECT) ?? '');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    let alive = true;
    void listProjects()
      .then((list) => alive && setProjects(list))
      .catch(() => alive && setProjects([]));
    return () => {
      alive = false;
    };
  }, [listProjects]);

  const fill = async () => {
    setBusy(true);
    setError('');
    try {
      if (project) localStorage.setItem(LAST_PROJECT, project);
      const { text } = await devEnvironment(project || undefined);
      if (text) onFill(text);
      else setError('Não encontrei nada do ambiente para preencher.');
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-1">
      <div className="flex items-center gap-2">
        <select className={SELECT} aria-label="Projeto git do ambiente" value={project} onChange={(e) => setProject(e.target.value)} disabled={busy}>
          <option value="">{projects === null ? 'Carregando projetos…' : 'Sem projeto git (só banco e Karaf)'}</option>
          {(projects ?? []).map((p) => (
            <option key={p.path} value={p.path}>
              {p.name} · {p.currentBranch}
            </option>
          ))}
        </select>
        <button type="button" className={BTN} disabled={busy} onClick={() => void fill()} title="Substitui o Ambiente por branch, último commit, banco e Karaf">
          <RefreshCw className={`w-3.5 h-3.5 ${busy ? 'animate-spin' : ''}`} /> Preencher do ambiente
        </button>
      </div>
      {error && <p className="text-xs text-red-600">{error}</p>}
    </div>
  );
};
