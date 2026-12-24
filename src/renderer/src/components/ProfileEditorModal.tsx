import React from 'react';
import { AutomationProfile } from '../../../shared/types';
import { useProfileEditorSettings } from '../hooks/profileeditor/useProfileEditorSettings';
import { useProfileEditorState } from '../hooks/profileeditor/useProfileEditorState';
import { ProfileEditorHeader } from './profileeditor/ProfileEditorHeader';
import { ProfileEditorBasicInfo } from './profileeditor/ProfileEditorBasicInfo';
import { ProfileEditorStepList } from './profileeditor/ProfileEditorStepList';
import { ProfileEditorStepDetails } from './profileeditor/ProfileEditorStepDetails';
import { ProfileEditorFooter } from './profileeditor/ProfileEditorFooter';
import { Modal } from './ui/Modal';

interface ProfileEditorModalProps {
  isOpen: boolean;
  onClose: () => void;
  profile: AutomationProfile | null;
  /** `false` quando a gravação falhou: o editor continua aberto com o que foi digitado. */
  onSave: (savedProfile: AutomationProfile) => Promise<boolean>;
}

export const ProfileEditorModal: React.FC<ProfileEditorModalProps> = ({ isOpen, onClose, profile, onSave }) => {
  const { dbConnections, globalDebugPort } = useProfileEditorSettings(isOpen);
  const editor = useProfileEditorState({ isOpen, onClose, profile, onSave });

  if (!isOpen) return null;

  return (
    <Modal
      open
      onClose={onClose}
      bare
      panelClassName="bg-card border border-border rounded-xl shadow-lg w-full max-w-5xl h-[90vh] flex flex-col overflow-hidden"
      closeOnBackdrop={false}
      closeOnEscape={false}
    >
      <ProfileEditorHeader isEditing={!!profile} onClose={onClose} />

      <ProfileEditorBasicInfo
        name={editor.name}
        description={editor.description}
        onNameChange={editor.setName}
        onDescriptionChange={editor.setDescription}
      />

      <div className="flex-1 flex overflow-hidden">
        <ProfileEditorStepList
          steps={editor.steps}
          editingStepIndex={editor.editingStepIndex}
          globalDebugPort={globalDebugPort}
          onSelect={editor.setEditingStepIndex}
          onAdd={editor.handleAddStep}
          onMove={editor.handleMoveStep}
          onRemove={editor.handleRemoveStep}
        />
        <ProfileEditorStepDetails
          step={editor.editingStep}
          stepIndex={editor.editingStepIndex}
          dbConnections={dbConnections}
          globalDebugPort={globalDebugPort}
          onUpdate={editor.handleUpdateCurrentStep}
          onSelectFile={editor.handleSelectFile}
          onSelectDirectory={editor.handleSelectDirectory}
        />
      </div>

      <ProfileEditorFooter isSaving={editor.isSaving} onClose={onClose} onSave={editor.handleSave} />
    </Modal>
  );
};
