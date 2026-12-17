import React from 'react';
import { GitBranch, HardDrive, KeyRound, FolderOpen, Cloud } from 'lucide-react';
import { AppSettings } from '../../../../../shared/types';

interface AzureTabProps {
  settings: AppSettings;
  setSettings: React.Dispatch<React.SetStateAction<AppSettings>>;
  renderPathStatusBadge: (field: keyof AppSettings) => React.ReactNode;
  onGoToDirs?: () => void;
}

const PRESET_BRANCHES = ['develop', 'master', 'main', 'release/37.0', 'release/38.0'];

export const AzureTab: React.FC<AzureTabProps> = ({
  settings,
  setSettings,
  renderPathStatusBadge,
  onGoToDirs
}) => {
  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 flex-1" id="field-azure">
      <div className="lg:col-span-12 space-y-4 flex flex-col">
        <div className="cockpit-panel rounded-xl p-5 space-y-4 border border-border">
          <div className="flex items-center justify-between pb-1 border-b border-border/60">
            <div>
              <h3 className="text-sm font-semibold text-foreground flex items-center gap-2">
                <GitBranch className="w-4 h-4 text-info" /> Configurações do Git & Azure DevOps
              </h3>
              <p className="text-2xs text-muted-foreground mt-0.5">
                Parâmetros para criação automatizada de Pull Requests e rastreamento de repositórios.
              </p>
            </div>
            <span className="text-2xs bg-info/10 text-info px-2 py-0.5 rounded font-mono font-bold">
              dev.azure.com
            </span>
          </div>

          <div className="space-y-4 text-xs">
            {/* Branch Padrão para Pull Requests */}
            <div className="space-y-2">
              <label htmlFor="azure-tab-1"
                className="block font-bold text-foreground flex items-center gap-1.5"
                title="Branch de destino sugerido ao criar um novo Pull Request no Azure DevOps (ex: develop, main)."
              >
                <GitBranch className="w-3.5 h-3.5 text-primary" /> Branch Padrão para Pull Requests:
              </label>
              <div className="flex flex-wrap items-center gap-2">
                <input id="azure-tab-1"
                  type="text"
                  value={settings.targetPrBranch}
                  onChange={(e) => setSettings({ ...settings, targetPrBranch: e.target.value })}
                  className="flex-1 min-w-[200px] bg-card border border-border rounded-xl px-3 py-2 text-foreground font-mono focus:outline-hidden focus:border-primary"
                  placeholder="develop"
                />
                {PRESET_BRANCHES.map((br) => (
                  <button
                    key={br}
                    type="button"
                    onClick={() => setSettings({ ...settings, targetPrBranch: br })}
                    className={`px-3 py-2 rounded-xl text-xs font-mono font-semibold transition-all border ${
                      settings.targetPrBranch === br
                        ? 'bg-primary/20 text-primary border-primary/40 font-bold'
                        : 'bg-card text-muted-foreground border-border hover:text-foreground hover:bg-muted'
                    }`}
                  >
                    {br}
                  </button>
                ))}
              </div>
              <p className="text-2xs text-muted-foreground">
                Branch alvo utilizada por padrão na aba <strong>Git & Azure DevOps</strong> ao gerar URLs diretas para Pull Requests no Azure.
              </p>
            </div>

            {/* O diretório base dos repositórios é editado só em Diretórios & IDE */}
            <div className="space-y-1.5 pt-2 border-t border-border/60">
              <div className="flex items-center justify-between">
                <span className="font-bold text-foreground flex items-center gap-1.5">
                  <HardDrive className="w-3.5 h-3.5 text-primary" />
                  Diretório Base dos Repositórios Git:
                </span>
                {renderPathStatusBadge('projectsPath')}
              </div>
              <p className="font-mono text-xs text-foreground break-all">{settings.projectsPath || 'Não configurado'}</p>
              <p className="text-2xs text-muted-foreground">
                O Hub Manager varre esta pasta procurando projetos Git com remote do Azure DevOps.
                {onGoToDirs && (
                  <>
                    {' '}
                    <button type="button" onClick={onGoToDirs} className="text-primary font-semibold hover:underline cursor-pointer">
                      Alterar em Diretórios &amp; IDE
                    </button>
                  </>
                )}
              </p>
            </div>

            {/* Token de Acesso Pessoal (PAT) do Azure DevOps */}
            <div className="space-y-1.5 pt-2 border-t border-border/60">
              <div className="flex items-center justify-between">
                <label htmlFor="azure-tab-3"
                  className="font-bold text-foreground flex items-center gap-1.5"
                  title="Personal Access Token (PAT) do Azure DevOps para consulta de Work Items e criação de branches baseadas em tarefas."
                >
                  <KeyRound className="w-3.5 h-3.5 text-info" />
                  Personal Access Token (PAT) do Azure DevOps:
                </label>
              </div>
              <div className="flex items-center space-x-2">
                <input id="azure-tab-3"
                  type="password"
                  value={settings.azureDevOpsToken || ''}
                  onChange={(e) => setSettings({ ...settings, azureDevOpsToken: e.target.value })}
                  className="flex-1 bg-card border border-input hover:border-info/50 rounded-[10px] px-3 py-2.5 text-foreground font-mono text-sm focus:outline-hidden focus:border-info transition-colors shadow-xs"
                  placeholder="Cole seu Personal Access Token do Azure DevOps (leitura de Work Items)"
                />
              </div>
              <p className="text-2xs text-muted-foreground">
                Utilizado pelo Hub Git para consultar Work Items e sugerir branches padronizadas com título e slug automáticos.
                Para baixar artefatos de pipeline, o token também precisa do escopo <code>Build (Read)</code>.
              </p>
            </div>

            {/* Pasta de download dos artefatos do Azure Pipelines */}
            <div className="space-y-1.5 pt-2 border-t border-border/60">
              <label htmlFor="azure-tab-artifacts-dir" className="font-bold text-foreground flex items-center gap-1.5">
                <FolderOpen className="w-3.5 h-3.5 text-info" />
                Pasta de download dos artefatos de pipeline:
              </label>
              <input id="azure-tab-artifacts-dir"
                type="text"
                value={settings.azureArtifactsDir || ''}
                onChange={(e) => setSettings({ ...settings, azureArtifactsDir: e.target.value })}
                className="w-full bg-card border border-input hover:border-info/50 rounded-[10px] px-3 py-2.5 text-foreground font-mono text-sm focus:outline-hidden focus:border-info transition-colors shadow-xs"
                placeholder="Padrão: %USERPROFILE%\Downloads\HubManager-Azure"
              />
              <p className="text-2xs text-muted-foreground">
                Os .zip baixados pelo botão “Artefatos” do Hub Git são gravados aqui como <code>&lt;build&gt;_&lt;artefato&gt;.zip</code>.
              </p>
            </div>

            {/* Rotinas direto do Azure (alternativa à CCW) */}
            <div className="space-y-2 pt-2 border-t border-border/60">
              <span className="font-bold text-foreground flex items-center gap-1.5">
                <Cloud className="w-3.5 h-3.5 text-info" />
                Rotinas pelo Azure DevOps (alternativa à CCW):
              </span>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label htmlFor="azure-routines-org" className="text-2xs font-semibold text-muted-foreground">Rotinas: organização</label>
                  <input id="azure-routines-org"
                    type="text"
                    value={settings.azureRoutinesOrg || ''}
                    onChange={(e) => setSettings({ ...settings, azureRoutinesOrg: e.target.value })}
                    className="w-full bg-card border border-input hover:border-info/50 rounded-[10px] px-3 py-2.5 text-foreground font-mono text-sm focus:outline-hidden focus:border-info transition-colors shadow-xs"
                    placeholder="Padrão: totvstfs (dev.azure.com/<organização>)"
                  />
                </div>
                <div className="space-y-1">
                  <label htmlFor="azure-routines-project" className="text-2xs font-semibold text-muted-foreground">Rotinas: projeto</label>
                  <input id="azure-routines-project"
                    type="text"
                    value={settings.azureRoutinesProject || ''}
                    onChange={(e) => setSettings({ ...settings, azureRoutinesProject: e.target.value })}
                    className="w-full bg-card border border-input hover:border-info/50 rounded-[10px] px-3 py-2.5 text-foreground font-mono text-sm focus:outline-hidden focus:border-info transition-colors shadow-xs"
                    placeholder="Padrão: Linha-Winthor"
                  />
                </div>
              </div>
              <div className="space-y-1">
                <label htmlFor="azure-pdv-dir" className="text-2xs font-semibold text-muted-foreground">Pasta dos compilados do PDV (rotina 2030)</label>
                <input id="azure-pdv-dir"
                  type="text"
                  value={settings.pdvCompiladosPath || ''}
                  onChange={(e) => setSettings({ ...settings, pdvCompiladosPath: e.target.value })}
                  className="w-full bg-card border border-input hover:border-info/50 rounded-[10px] px-3 py-2.5 text-foreground font-mono text-sm focus:outline-hidden focus:border-info transition-colors shadow-xs"
                  placeholder="Padrão: C:\Winvarejo\Compilados"
                />
              </div>
              <p className="text-2xs text-muted-foreground">
                Na aba <strong>Azure</strong> das Rotinas, o Hub lista as <strong>releases</strong> liberadas (estágios da CCW) e as builds do pipeline <code>PCSIS&lt;código&gt;</code> (PDV: <code>PCINF2030MG</code>) e instala a escolhida.
                Usa o mesmo PAT acima: escopo <code>Build (Read)</code> e, para ver as releases, também <code>Release (Read)</code>. A organização e o projeto só precisam mudar se não forem os padrões.
              </p>
            </div>
          </div>

          {/* Box Informativo de Integração Azure */}
          <div className="bg-info/10 rounded-xl p-3 text-xs text-foreground space-y-1">
            <span className="font-bold text-info block flex items-center gap-1.5">
              <GitBranch className="w-4 h-4" /> Integração com o Azure DevOps (dev.azure.com)
            </span>
            <p className="text-2xs text-muted-foreground leading-relaxed">
              O painel lê automaticamente as configurações dos repositórios localizados em seu computador (identificando a organização, projeto e nome do repositório no Azure DevOps). Ao clicar para abrir um Pull Request, a URL é montada com o <code>sourceRef</code> (sua branch local) e o <code>targetRef</code> (a branch padrão configurada acima).
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};
