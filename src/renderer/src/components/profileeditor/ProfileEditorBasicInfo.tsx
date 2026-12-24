import React, { useId } from 'react';

interface ProfileEditorBasicInfoProps {
  name: string;
  description: string;
  onNameChange: (value: string) => void;
  onDescriptionChange: (value: string) => void;
}

const INPUT =
  'w-full bg-input/50 border border-border rounded-lg px-3 py-1.5 text-sm text-foreground focus:outline-hidden focus:ring-1 focus:ring-primary';

export const ProfileEditorBasicInfo: React.FC<ProfileEditorBasicInfoProps> = ({
  name,
  description,
  onNameChange,
  onDescriptionChange
}) => {
  const id = useId();
  return (
    <div className="px-6 py-3 border-b border-border bg-background grid grid-cols-1 md:grid-cols-2 gap-4">
      <div>
        <label htmlFor={`${id}-name`} className="block text-xs font-semibold text-muted-foreground mb-1">
          Nome do perfil
        </label>
        <input
          id={`${id}-name`}
          type="text"
          value={name}
          onChange={(e) => onNameChange(e.target.value)}
          placeholder="Ex: Minha Stack, Frontend + Backend..."
          className={INPUT}
        />
      </div>
      <div>
        <label htmlFor={`${id}-description`} className="block text-xs font-semibold text-muted-foreground mb-1">
          Descrição (opcional)
        </label>
        <input
          id={`${id}-description`}
          type="text"
          value={description}
          onChange={(e) => onDescriptionChange(e.target.value)}
          placeholder="Ex: PostgreSQL, SSO na 8787, Gateway 8080, API 8888, App 3000..."
          className={INPUT}
        />
      </div>
    </div>
  );
};
