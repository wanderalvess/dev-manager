import React from 'react';
import type { AppSettings } from '../../../../../shared/types';
import { useDirsTabFields } from '../../../hooks/settings/useDirsTabFields';
import { getAppPage } from '../../../utils/appPages';
import { SETTINGS_INPUT_CLASS, SettingsCard, SettingsField } from '../SettingsCard';
import { SettingsPathField } from '../SettingsPathField';

interface QualityTautPanelProps {
  settings: AppSettings;
  setSettings: React.Dispatch<React.SetStateAction<AppSettings>>;
  renderPathStatusBadge: (field: keyof AppSettings) => React.ReactNode;
  validateSinglePath: (field: keyof AppSettings, value: string) => Promise<void>;
  handleBrowseDirectory: (field: keyof AppSettings) => Promise<void>;
  className?: string;
}

/** Projeto de testes automatizados (Cypress / TAUT) e prefixo das chaves Zephyr. */
export const QualityTautPanel: React.FC<QualityTautPanelProps> = ({
  settings,
  setSettings,
  renderPathStatusBadge,
  validateSinglePath,
  handleBrowseDirectory,
  className
}) => {
  const { setField, setPathField } = useDirsTabFields({ setSettings, validateSinglePath });

  return (
    <SettingsCard
      title="Testes automatizados (TAUT)"
      description={`O projeto Cypress usado por ${getAppPage('quality-taut').label} e pelas ferramentas MCP da IA.`}
      className={className}
    >
      <SettingsPathField
        id="field-tautProjectPath"
        inputId="quality-taut-path"
        label="Pasta do projeto de testes"
        status={renderPathStatusBadge('tautProjectPath')}
        value={settings.tautProjectPath}
        placeholder="Ex: C:\Projetos\taut"
        onChange={(val) => setPathField('tautProjectPath', val)}
        onBrowse={() => void handleBrowseDirectory('tautProjectPath')}
        hint={
          <>
            Em branco, o Hub procura <code className="font-mono">taut*</code>, <code className="font-mono">cypress-tests</code>,{' '}
            <code className="font-mono">cypress</code> ou <code className="font-mono">e2e-tests</code> na pasta dos projetos.
          </>
        }
      />
      <SettingsField
        id="field-tautKeyPrefix"
        label="Prefixo das chaves do Zephyr"
        htmlFor="quality-taut-key-prefix"
        optional
        hint="Em branco, aceita qualquer chave no formato ABC-T123."
      >
        <div className="max-w-56">
          <input
            id="quality-taut-key-prefix"
            value={settings.tautKeyPrefix || ''}
            onChange={(e) => setField('tautKeyPrefix', e.target.value)}
            placeholder="Ex: PROJ-T"
            className={SETTINGS_INPUT_CLASS}
          />
        </div>
      </SettingsField>
    </SettingsCard>
  );
};
