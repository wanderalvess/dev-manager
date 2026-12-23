import React, { useState } from 'react';
import { AlertTriangle, CheckCircle2, FolderOpen, Loader2, Trash2 } from 'lucide-react';
import type { TestCompleteProjectListing } from '../../../../../shared/testCompleteProjectTypes';
import type { TestCompleteProjectFolder } from '../../../../../shared/testCompleteSettings';
import { plural } from '../../../../../shared/testCompleteText';
import { BUTTON_CLASS, LONG_TEXT_CLASS, PRIMARY_BUTTON_CLASS, Section, TABLE_CLASS, TD_CLASS, TH_CLASS } from '../Section';

const INPUT_CLASS = 'h-9 px-3 rounded-[8px] border border-border bg-background text-sm text-foreground min-w-0';

const Status: React.FC<{ listing: TestCompleteProjectListing | undefined }> = ({ listing }) => {
  if (!listing) return <Loader2 className="w-4 h-4 animate-spin text-muted-foreground" aria-label="Lendo a pasta" />;
  if (listing.problem) {
    return (
      <span className="flex items-start gap-1.5">
        <AlertTriangle className="w-3.5 h-3.5 text-warning shrink-0 mt-px" /> {listing.problem}
      </span>
    );
  }
  return (
    <div className="space-y-1">
      <span className="flex items-center gap-1.5">
        <CheckCircle2 className="w-3.5 h-3.5 text-success shrink-0" /> {plural(listing.scenarios.length, 'cenário', 'cenários')}
      </span>
      {listing.problems.length > 0 && (
        <details className="text-muted-foreground">
          <summary className="cursor-pointer">{plural(listing.problems.length, 'arquivo ficou de fora', 'arquivos ficaram de fora')}</summary>
          <ul className={`mt-1 space-y-0.5 ${LONG_TEXT_CLASS}`}>
            {listing.problems.map((p) => (
              <li key={`${p.file} ${p.reason}`}>
                {p.file}: {p.reason}
              </li>
            ))}
          </ul>
        </details>
      )}
    </div>
  );
};

interface Props {
  projects: TestCompleteProjectFolder[];
  listings: TestCompleteProjectListing[] | null;
  onAdd: (routine: string, folder: string) => void;
  onRemove: (id: string) => void;
}

export const ProjectFolders: React.FC<Props> = ({ projects, listings, onAdd, onRemove }) => {
  const [routine, setRoutine] = useState('');
  const [folder, setFolder] = useState('');
  const repeated = projects.some((p) => p.folder.toLowerCase() === folder.trim().toLowerCase());
  const choose = async () => {
    const picked = await window.electronAPI.testCompleteChooseProjectFolder();
    if (picked) setFolder(picked);
  };
  const add = (event: React.FormEvent) => {
    event.preventDefault();
    if (!routine.trim() || !folder.trim() || repeated) return;
    onAdd(routine, folder);
    setFolder('');
  };

  return (
    <Section title="Projetos por rotina" hint="Uma rotina pode ter várias pastas, como cópias do projeto. O Hub só lê os arquivos.">
      {projects.length > 0 && (
        <div className="overflow-x-auto mb-3">
          <table className={TABLE_CLASS}>
            <thead>
              <tr>
                <th className={TH_CLASS}>Rotina</th>
                <th className={TH_CLASS}>Pasta do projeto</th>
                <th className={TH_CLASS}>Situação</th>
                <th className={TH_CLASS}>
                  <span className="sr-only">Ações</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {projects.map((project) => (
                <tr key={project.id}>
                  <td className={`${TD_CLASS} font-medium text-foreground`}>{project.routine}</td>
                  <td className={`${TD_CLASS} ${LONG_TEXT_CLASS}`}>{project.folder}</td>
                  <td className={TD_CLASS}>
                    <Status listing={listings?.find((l) => l.id === project.id && l.folder === project.folder)} />
                  </td>
                  <td className={`${TD_CLASS} text-right`}>
                    <button type="button" onClick={() => onRemove(project.id)} className={BUTTON_CLASS} title="Tira da lista; a pasta continua no lugar">
                      <Trash2 className="w-3.5 h-3.5" /> Remover
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <form onSubmit={add} className="flex flex-wrap items-end gap-2">
        <label className="flex flex-col gap-1 text-xs text-muted-foreground w-48">
          Rotina
          <input className={INPUT_CLASS} value={routine} onChange={(e) => setRoutine(e.target.value)} list="testcomplete-routines" />
          <datalist id="testcomplete-routines">
            {[...new Set(projects.map((p) => p.routine))].map((name) => (
              <option key={name} value={name} />
            ))}
          </datalist>
        </label>
        <label className="flex flex-col gap-1 text-xs text-muted-foreground flex-1 basis-72 min-w-0">
          Pasta do projeto, a que tem a subpasta Script
          <input className={INPUT_CLASS} value={folder} onChange={(e) => setFolder(e.target.value)} />
        </label>
        <button type="button" onClick={choose} className={`${BUTTON_CLASS} h-9`}>
          <FolderOpen className="w-3.5 h-3.5" /> Procurar
        </button>
        <button type="submit" disabled={!routine.trim() || !folder.trim() || repeated} className={PRIMARY_BUTTON_CLASS}>
          Adicionar pasta
        </button>
      </form>
      {repeated && folder.trim() && <p className="text-xs text-muted-foreground mt-2">Esta pasta já está na lista.</p>}
    </Section>
  );
};
