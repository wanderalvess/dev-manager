import React from 'react';
import { ArrowUpRight } from 'lucide-react';
import type { DatabaseConnectionConfig, DatabaseType } from '../../../../../shared/types';
import { getAppPage } from '../../../utils/appPages';
import { SETTINGS_BUTTON_CLASS, SETTINGS_GRID_2, SETTINGS_SELECT_CLASS, SettingsCard, SettingsField } from '../SettingsCard';

interface IntegrationEssentialsCardProps {
  connections: DatabaseConnectionConfig[];
  connectionId?: string;
  onChange: (connectionId?: string) => void;
  /** Banco do PDV (camada PDV): opcional, o Monitor do WSH não usa. */
  pdvConnectionId?: string;
  onPdvChange: (connectionId?: string) => void;
  onOpenPage?: () => void;
}

interface ConnectionPickerProps {
  id: string;
  label: string;
  optional?: boolean;
  type: DatabaseType;
  connections: DatabaseConnectionConfig[];
  value?: string;
  onChange: (connectionId?: string) => void;
  hint: string;
  /** Nome do banco na dica de lista vazia ("Oracle"). */
  databaseName: string;
}

const ConnectionPicker: React.FC<ConnectionPickerProps> = ({ id, label, optional, type, connections, value, onChange, hint, databaseName }) => {
  const options = connections.filter((conn) => conn.type === type);
  return (
    <SettingsField
      label={label}
      htmlFor={id}
      optional={optional}
      hint={options.length === 0 ? `Nenhuma conexão ${databaseName} ainda. Cadastre em ${getAppPage('database').label}.` : hint}
    >
      <select id={id} value={value || ''} onChange={(e) => onChange(e.target.value || undefined)} className={SETTINGS_SELECT_CLASS}>
        <option value="">Nenhuma</option>
        {options.map((conn) => (
          <option key={conn.id} value={conn.id}>
            {conn.name}
          </option>
        ))}
      </select>
    </SettingsField>
  );
};

/**
 * O essencial da aba: o Monitor do WSH só precisa saber em qual Oracle o WSH grava (a PCINTEGRACAOCORE), gravado na
 * camada WinThor. Ao lado, opcional, o Postgres do PDV (camada PDV), usado pelo pré-voo e pelo Rastrear lote.
 */
export const IntegrationEssentialsCard: React.FC<IntegrationEssentialsCardProps> = ({
  connections,
  connectionId,
  onChange,
  pdvConnectionId,
  onPdvChange,
  onOpenPage
}) => {
  const page = getAppPage('integration-trace').label;
  return (
    <SettingsCard
      id="field-integrationEssentials"
      title="Bancos"
      description="Só o primeiro é necessário para o Monitor do WSH: ele lê a PCINTEGRACAOCORE, sem senha nem chave do PDVSync."
      actions={
        <button type="button" onClick={onOpenPage} className={SETTINGS_BUTTON_CLASS}>
          Abrir {page}
          <ArrowUpRight className="w-3.5 h-3.5 text-muted-foreground" aria-hidden="true" />
        </button>
      }
    >
      <div className={SETTINGS_GRID_2}>
        <ConnectionPicker
          id="integration-wsh-connection"
          label="Oracle onde o WSH grava"
          type="oracle"
          databaseName="Oracle"
          connections={connections}
          value={connectionId}
          onChange={onChange}
          hint="O mesmo da retaguarda."
        />
        <ConnectionPicker
          id="integration-pdv-connection"
          label="Postgres do PDV"
          optional
          type="postgres"
          databaseName="Postgres"
          connections={connections}
          value={pdvConnectionId}
          onChange={onPdvChange}
          hint="O pré-voo testa o banco e o Rastrear lote confirma a chegada nele."
        />
      </div>
    </SettingsCard>
  );
};
