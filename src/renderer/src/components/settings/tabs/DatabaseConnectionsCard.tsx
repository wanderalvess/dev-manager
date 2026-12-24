import React from 'react';
import type { AppSettings } from '../../../../../shared/types';
import { getAppPage } from '../../../utils/appPages';
import { SettingsCard } from '../SettingsCard';
import { SettingsOwnerLink } from '../SettingsOwnerLink';

interface DatabaseConnectionsCardProps {
  settings: AppSettings;
  onNavigate?: (page: string) => void;
}

/** Quantas conexões existem. Criar, testar e excluir é na tela Banco de Dados. */
export const DatabaseConnectionsCard: React.FC<DatabaseConnectionsCardProps> = ({ settings, onNavigate }) => {
  const count = settings.databaseConnections?.length ?? 0;
  return (
    <SettingsCard title="Conexões">
      <SettingsOwnerLink
        id="field-databaseConnections"
        label="Conexões de banco de dados"
        value={count === 0 ? 'Nenhuma conexão' : count === 1 ? '1 conexão' : `${count} conexões`}
        actionLabel={`Abrir ${getAppPage('database').label}`}
        onAction={() => onNavigate?.('database')}
      />
    </SettingsCard>
  );
};
