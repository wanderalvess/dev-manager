import React from 'react';
import { KeyRound, CheckCircle2 } from 'lucide-react';
import { AppSettings } from '../../../../../shared/types';

interface AzureTokenCardProps {
  settings: AppSettings;
  setSettings: React.Dispatch<React.SetStateAction<AppSettings>>;
}

/** Token (PAT) do Azure DevOps, num cartão só dele: é usado pelo Hub Git, pelos artefatos e pelas rotinas. */
export const AzureTokenCard: React.FC<AzureTokenCardProps> = ({ settings, setSettings }) => {
  const saved = Boolean(settings.hasAzureDevOpsToken) && !settings.azureDevOpsToken;
  return (
    <div className="cockpit-panel rounded-xl p-5 space-y-3 border border-border" id="field-azure-token">
      <div className="flex items-center justify-between pb-1 border-b border-border/60">
        <div>
          <h3 className="text-sm font-semibold text-foreground flex items-center gap-2">
            <KeyRound className="w-4 h-4 text-info" /> Token de acesso ao Azure DevOps
          </h3>
          <p className="text-2xs text-muted-foreground mt-0.5">
            Um só token para o Hub Git, os artefatos de pipeline e o download de rotinas pelo Azure.
          </p>
        </div>
        {saved && (
          <span className="text-2xs bg-success/10 text-success px-2 py-0.5 rounded font-bold flex items-center gap-1">
            <CheckCircle2 className="w-3 h-3" /> Token salvo
          </span>
        )}
      </div>
      <div className="space-y-1.5 text-xs">
        <label htmlFor="azure-tab-3" className="font-bold text-foreground">
          Personal Access Token (PAT):
        </label>
        <input
          id="azure-tab-3"
          type="password"
          autoComplete="off"
          value={settings.azureDevOpsToken || ''}
          onChange={(e) => setSettings({ ...settings, azureDevOpsToken: e.target.value })}
          className="w-full bg-card border border-input hover:border-info/50 rounded-[10px] px-3 py-2.5 text-foreground font-mono text-sm focus:outline-hidden focus:border-info transition-colors shadow-xs"
          placeholder={saved ? 'Já salvo. Cole outro token só se quiser trocar.' : 'Cole aqui o Personal Access Token do Azure DevOps'}
        />
        <p className="text-2xs text-muted-foreground leading-relaxed">
          Gere em Azure DevOps → User settings → Personal access tokens. Escopos: <code>Work Items (Read)</code> para o Hub Git,{' '}
          <code>Build (Read)</code> para artefatos e rotinas e <code>Release (Read)</code> para ver as releases das rotinas.
        </p>
      </div>
    </div>
  );
};
