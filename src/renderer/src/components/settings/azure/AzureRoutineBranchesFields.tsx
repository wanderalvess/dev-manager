import React from 'react';
import { AppSettings } from '../../../../../shared/types';

interface AzureRoutineBranchesFieldsProps {
  settings: AppSettings;
  setSettings: React.Dispatch<React.SetStateAction<AppSettings>>;
}

const INPUT =
  'w-full bg-card border border-input hover:border-info/50 rounded-[10px] px-3 py-2.5 text-foreground font-mono text-sm focus:outline-hidden focus:border-info transition-colors shadow-xs';

/** Quais branches a aba Azure das Rotinas mostra: master, o suporte atual e, no período, a release. */
export const AzureRoutineBranchesFields: React.FC<AzureRoutineBranchesFieldsProps> = ({ settings, setSettings }) => {
  const set = (patch: Partial<AppSettings>) => setSettings({ ...settings, ...patch });
  return (
    <div className="space-y-2 pt-2 border-t border-border/60">
      <span className="font-bold text-foreground">Branches mostradas na aba Azure das Rotinas</span>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div className="space-y-1">
          <label htmlFor="azure-support-branch" className="text-2xs font-semibold text-muted-foreground">Branch de suporte atual</label>
          <input
            id="azure-support-branch"
            type="text"
            value={settings.azureSupportBranch || ''}
            onChange={(e) => set({ azureSupportBranch: e.target.value })}
            className={INPUT}
            placeholder="Ex: support/38.0 (vazio = qualquer support/*)"
          />
        </div>
        <div className="space-y-1">
          <label htmlFor="azure-release-branch" className="text-2xs font-semibold text-muted-foreground">Branch de release atual</label>
          <input
            id="azure-release-branch"
            type="text"
            value={settings.azureReleaseBranch || ''}
            onChange={(e) => set({ azureReleaseBranch: e.target.value })}
            className={INPUT}
            placeholder="Ex: release/39.0 (vazio = qualquer release/*)"
          />
        </div>
        <div className="space-y-1">
          <label htmlFor="azure-release-start" className="text-2xs font-semibold text-muted-foreground">Período de release: início</label>
          <input
            id="azure-release-start"
            type="date"
            value={settings.azureReleaseStart || ''}
            onChange={(e) => set({ azureReleaseStart: e.target.value })}
            className={INPUT}
          />
        </div>
        <div className="space-y-1">
          <label htmlFor="azure-release-end" className="text-2xs font-semibold text-muted-foreground">Período de release: fim</label>
          <input
            id="azure-release-end"
            type="date"
            value={settings.azureReleaseEnd || ''}
            onChange={(e) => set({ azureReleaseEnd: e.target.value })}
            className={INPUT}
          />
        </div>
        <div className="space-y-1">
          <label htmlFor="azure-master-cycle" className="text-2xs font-semibold text-muted-foreground">Ciclo da master (primeiro número da versão)</label>
          <input
            id="azure-master-cycle"
            type="text"
            inputMode="numeric"
            value={settings.azureMasterCycle || ''}
            onChange={(e) => set({ azureMasterCycle: e.target.value })}
            className={INPUT}
            placeholder="Ex: 39"
          />
        </div>
        <div className="space-y-1">
          <label htmlFor="azure-develop-cycle" className="text-2xs font-semibold text-muted-foreground">Ciclo da develop (primeiro número da versão)</label>
          <input
            id="azure-develop-cycle"
            type="text"
            inputMode="numeric"
            value={settings.azureDevelopCycle || ''}
            onChange={(e) => set({ azureDevelopCycle: e.target.value })}
            className={INPUT}
            placeholder="Ex: 40"
          />
        </div>
      </div>
      <p className="text-2xs text-muted-foreground leading-relaxed">
        A lista mostra só <code>master</code>, <code>develop</code> e a branch de suporte. O botão <strong>Release</strong> só aparece entre as
        datas acima (sem nenhuma data, fica escondido). As demais branches (feature, dev) não entram na lista. Os ciclos servem à busca pela issue pai: a versão de suporte vem da branch de suporte (support/38.0 → 38), a da release da branch de release (só no período), e a master e a develop vêm dos números digitados; a lista mostra a última build de cada uma.
      </p>
    </div>
  );
};
