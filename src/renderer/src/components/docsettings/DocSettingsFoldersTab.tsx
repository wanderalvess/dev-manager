import React from 'react';
import { GitBranch } from 'lucide-react';
import type { DocFolderConfig } from '../../../../shared/types';
import { DocSettingsToggleCard } from './DocSettingsToggleCard';
import { DocSettingsFolderList } from './DocSettingsFolderList';

interface DocSettingsFoldersTabProps {
  docFolders: DocFolderConfig[];
  indexProjectsDocs: boolean;
  isAddingFolder: boolean;
  copiedFolderPath: string | null;
  onToggleIndexProjects: (checked: boolean) => Promise<void>;
  onAddFolder: () => Promise<unknown>;
  onRemoveFolder: (path: string) => Promise<void>;
  onCopyPath: (path: string) => void;
  onOpenInExplorer: (path: string) => void;
}

export const DocSettingsFoldersTab: React.FC<DocSettingsFoldersTabProps> = ({ indexProjectsDocs, onToggleIndexProjects, ...listProps }) => (
  <div className="space-y-4">
    <DocSettingsToggleCard
      icon={<GitBranch className="w-3.5 h-3.5" />}
      title="Projetos Git"
      description="Inclui os documentos (.md, .txt, .pdf e .docx) de todos os projetos Git da pasta de projetos."
      checked={indexProjectsDocs}
      onToggle={onToggleIndexProjects}
    />
    <DocSettingsFolderList {...listProps} />
  </div>
);
