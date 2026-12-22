import React from 'react';
import { GitBranch, RotateCcw } from 'lucide-react';
import type { DocFolderConfig, DocsIndexStatus } from '../../../../shared/types';
import { DocSettingsEmbeddingCard } from './DocSettingsEmbeddingCard';
import { DocSettingsToggleCard } from './DocSettingsToggleCard';
import { DocSettingsFolderList } from './DocSettingsFolderList';

interface DocSettingsFoldersTabProps {
  status?: DocsIndexStatus | null;
  onOpenModelHelp?: () => void;
  docFolders: DocFolderConfig[];
  indexProjectsDocs: boolean;
  autoReindexOnChange: boolean;
  isAddingFolder: boolean;
  copiedFolderPath: string | null;
  onToggleIndexProjects: (checked: boolean) => Promise<void>;
  onToggleAutoReindex: (checked: boolean) => Promise<void>;
  onAddFolder: () => Promise<void>;
  onRemoveFolder: (path: string) => Promise<void>;
  onCopyPath: (path: string) => void;
  onOpenInExplorer: (path: string) => void;
}

export const DocSettingsFoldersTab: React.FC<DocSettingsFoldersTabProps> = ({
  status,
  onOpenModelHelp,
  indexProjectsDocs,
  autoReindexOnChange,
  onToggleIndexProjects,
  onToggleAutoReindex,
  ...listProps
}) => (
  <div className="space-y-4">
    <DocSettingsEmbeddingCard status={status} onOpenModelHelp={onOpenModelHelp} />

    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
      <DocSettingsToggleCard
        icon={<GitBranch className="w-3.5 h-3.5" />}
        iconWrapperClass="bg-warning/10 text-warning"
        title="Projetos Git"
        description="Inclui os documentos (.md, .txt, .pdf e .docx) de todos os projetos Git da pasta de projetos."
        checked={indexProjectsDocs}
        onToggle={onToggleIndexProjects}
        activeLabel="Ligado"
        inactiveLabel="Desligado (clique para ligar)"
      />
      <DocSettingsToggleCard
        icon={<RotateCcw className="w-3.5 h-3.5" />}
        iconWrapperClass="bg-primary/10 text-primary"
        title="Atualizar sozinho"
        description="Quando um arquivo muda, a lista e a busca se atualizam sem você pedir."
        checked={autoReindexOnChange}
        onToggle={onToggleAutoReindex}
        activeLabel="Ligado"
        inactiveLabel="Só pelo botão Atualizar (clique para ligar)"
      />
    </div>

    <DocSettingsFolderList {...listProps} />
  </div>
);
