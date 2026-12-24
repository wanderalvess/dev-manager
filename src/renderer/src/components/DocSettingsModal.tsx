import React, { useState } from 'react';
import { DocFolderConfig, ConfluenceSourceConfig, JiraSourceConfig } from '../../../shared/types';
import { useDocSettingsFolderActions } from '../hooks/docsettings/useDocSettingsFolderActions';
import { useAtlassianSourceEditors } from '../hooks/docsettings/useAtlassianSourceEditors';
import { DocSettingsHeader } from './docsettings/DocSettingsHeader';
import { DocSettingsTabs, type DocSettingsTab } from './docsettings/DocSettingsTabs';
import { DocSettingsFoldersTab } from './docsettings/DocSettingsFoldersTab';
import { DocSettingsSourcesTab } from './docsettings/DocSettingsSourcesTab';
import { UI_PRIMARY_BUTTON_CLASS } from './ui/LoadState';
import { Modal } from './ui/Modal';

interface DocSettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  // Pastas locais e Git
  docFolders: DocFolderConfig[];
  indexProjectsDocs: boolean;
  isAddingFolder?: boolean;
  onToggleIndexProjects: (checked: boolean) => Promise<void>;
  onAddFolder: () => Promise<unknown>;
  onRemoveFolder: (path: string) => Promise<void>;
  // Confluence
  confluenceSources: ConfluenceSourceConfig[];
  onSaveConfluenceSource: (source: ConfluenceSourceConfig) => Promise<boolean>;
  onDeleteConfluenceSource: (id: string) => Promise<void>;
  onToggleConfluenceEnabled: (source: ConfluenceSourceConfig, enabled: boolean) => Promise<void>;
  onTestConfluenceConnection: (source: ConfluenceSourceConfig) => Promise<{ success: boolean; message: string }>;
  // Jira
  jiraSources: JiraSourceConfig[];
  onSaveJiraSource: (source: JiraSourceConfig) => Promise<boolean>;
  onDeleteJiraSource: (id: string) => Promise<void>;
  onToggleJiraEnabled: (source: JiraSourceConfig, enabled: boolean) => Promise<void>;
  onTestJiraConnection: (source: JiraSourceConfig) => Promise<{ success: boolean; message: string }>;
}

/** Gerenciar fontes: de onde vêm os documentos. IA, modelo de busca e "Atualizar sozinho" ficam em Configurar. */
export const DocSettingsModal: React.FC<DocSettingsModalProps> = (props) => {
  const { isOpen, onClose, docFolders, confluenceSources, jiraSources } = props;
  const [activeTab, setActiveTab] = useState<DocSettingsTab>('folders');

  const folderActions = useDocSettingsFolderActions();
  const atlassian = useAtlassianSourceEditors(props);
  // Com um formulário aberto, Esc não fecha: perderia o que foi digitado.
  const isEditing = atlassian.editingConfluenceSource !== null || atlassian.editingJiraSource !== null;

  return (
    <Modal
      open={isOpen}
      onClose={onClose}
      bare
      ariaLabel="Gerenciar fontes"
      panelClassName="bg-card border border-border rounded-xl shadow-lg w-full max-w-3xl max-h-[86vh] flex flex-col overflow-hidden animate-in zoom-in-95 duration-150"
      closeOnBackdrop={false}
      closeOnEscape={!isEditing}
    >
      <DocSettingsHeader onClose={onClose} />
      <DocSettingsTabs
        activeTab={activeTab}
        onChange={setActiveTab}
        foldersCount={docFolders.length}
        sourcesCount={confluenceSources.length + jiraSources.length}
      />

      <div className="p-5 overflow-y-auto space-y-4">
        {activeTab === 'folders' && (
          <DocSettingsFoldersTab
            docFolders={docFolders}
            indexProjectsDocs={props.indexProjectsDocs}
            isAddingFolder={props.isAddingFolder ?? false}
            copiedFolderPath={folderActions.copiedFolderPath}
            onToggleIndexProjects={props.onToggleIndexProjects}
            onAddFolder={props.onAddFolder}
            onRemoveFolder={props.onRemoveFolder}
            onCopyPath={folderActions.handleCopyFolderPath}
            onOpenInExplorer={folderActions.handleOpenFolderInExplorer}
          />
        )}

        {activeTab === 'sources' && (
          <DocSettingsSourcesTab
            confluenceSources={confluenceSources}
            editingConfluenceSource={atlassian.editingConfluenceSource}
            setEditingConfluenceSource={atlassian.setEditingConfluenceSource}
            isTestingConfluenceId={atlassian.isTestingConfluenceId}
            confluenceTestResults={atlassian.confluenceTestResults}
            onSubmitConfluence={atlassian.handleSaveConfluence}
            onTestConfluence={atlassian.handleTestConfluence}
            onDeleteConfluenceSource={props.onDeleteConfluenceSource}
            onToggleConfluenceEnabled={props.onToggleConfluenceEnabled}
            jiraSources={jiraSources}
            editingJiraSource={atlassian.editingJiraSource}
            setEditingJiraSource={atlassian.setEditingJiraSource}
            isTestingJiraId={atlassian.isTestingJiraId}
            jiraTestResults={atlassian.jiraTestResults}
            onSubmitJira={atlassian.handleSaveJira}
            onTestJira={atlassian.handleTestJira}
            onDeleteJiraSource={props.onDeleteJiraSource}
            onToggleJiraEnabled={props.onToggleJiraEnabled}
          />
        )}
      </div>

      <div className="p-3.5 px-5 border-t border-border bg-muted/25 flex justify-end shrink-0">
        <button type="button" onClick={onClose} className={UI_PRIMARY_BUTTON_CLASS}>
          Concluir
        </button>
      </div>
    </Modal>
  );
};
