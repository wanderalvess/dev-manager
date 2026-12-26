import React, { useState } from 'react';
import {
  GitMerge,
  ArrowDown,
  Plus,
  Trash2,
  ChevronUp,
  ChevronDown,
  Play,
  Save,
  ShieldCheck,
  FolderGit2,
  UploadCloud
} from 'lucide-react';
import type { DependencyChainNode, DeployProfile, GitProjectInfo } from '../../../../../shared/types';
import { Modal } from '../../ui/Modal';
import { UI_BUTTON_CLASS, UI_PRIMARY_BUTTON_CLASS } from '../../ui/LoadState';
import { readChainKarafCommands, useChainKarafCommands } from '../../../hooks/deploy/useChainKarafCommands';
import { buildProfileFromDependencyChain, validateDependencyChain } from '../../../utils/dependencyChainUtils';
import { showToast } from '../../ToastHost';

interface DependencyChainModalProps {
  isOpen: boolean;
  onClose: () => void;
  projects: GitProjectInfo[];
  onSaveProfile: (profile: DeployProfile) => Promise<boolean>;
  onRunProfile?: (profile: DeployProfile) => void;
}

export const DependencyChainModal: React.FC<DependencyChainModalProps> = ({
  isOpen,
  onClose,
  projects,
  onSaveProfile,
  onRunProfile
}) => {
  const [chainName, setChainName] = useState('Cadeia multi-módulos');
  const [createPomBackups, setCreatePomBackups] = useState(true);
  const [installOnKaraf, setInstallOnKaraf] = useState(true);
  const [isBusy, setIsBusy] = useState(false);
  const [nodes, setNodes] = useState<DependencyChainNode[]>([
    { id: '1', projectName: '', projectPath: '', skipTests: true },
    { id: '2', projectName: '', projectPath: '', skipTests: true },
    { id: '3', projectName: '', projectPath: '', skipTests: true }
  ]);
  const lastPath = nodes[nodes.length - 1]?.projectPath ?? '';
  const karaf = useChainKarafCommands(lastPath, isOpen && installOnKaraf);

  if (!isOpen) return null;

  const handleSelectProject = (index: number, projectPath: string) => {
    const proj = projects.find((p) => p.path === projectPath);
    const projectName = proj ? proj.name : projectPath.split(/[/\\]/).pop() || '';
    setNodes((prev) =>
      prev.map((n, idx) => (idx === index ? { ...n, projectPath, projectName } : n))
    );
  };

  const handleMoveNode = (index: number, direction: 'up' | 'down') => {
    const target = direction === 'up' ? index - 1 : index + 1;
    if (target < 0 || target >= nodes.length) return;
    setNodes((prev) => {
      const copy = [...prev];
      const temp = copy[index];
      copy[index] = copy[target];
      copy[target] = temp;
      return copy;
    });
  };

  const handleAddNode = () => {
    setNodes((prev) => [
      ...prev,
      { id: String(Date.now()), projectName: '', projectPath: '', skipTests: true }
    ]);
  };

  const handleRemoveNode = (index: number) => {
    if (nodes.length <= 2) {
      showToast('A cadeia precisa de pelo menos 2 camadas.', 'info');
      return;
    }
    setNodes((prev) => prev.filter((_, idx) => idx !== index));
  };

  /** Monta e salva o perfil da cadeia; `null` quando falta algo ou não foi possível salvar. */
  const saveChain = async (): Promise<DeployProfile | null> => {
    const val = validateDependencyChain(nodes);
    if (!val.valid) {
      showToast(val.error || 'Configuração inválida', 'error');
      return null;
    }
    setIsBusy(true);
    try {
      // Relido no clique: a versão pode ter mudado desde que o projeto foi escolhido.
      const commands = installOnKaraf ? await readChainKarafCommands(lastPath) : null;
      if (installOnKaraf && !commands) {
        showToast('A cadeia foi salva sem a instalação no Karaf: o pom.xml da última camada não informa a versão.', 'info');
      }
      const profile = buildProfileFromDependencyChain(chainName, nodes, createPomBackups, commands);
      return (await onSaveProfile(profile)) ? profile : null;
    } catch (err: any) {
      showToast(`Não foi possível salvar a cadeia: ${err?.message || err}`, 'error');
      return null;
    } finally {
      setIsBusy(false);
    }
  };

  const handleSaveOnly = async () => {
    const profile = await saveChain();
    if (!profile) return;
    showToast(`Perfil "${profile.name}" salvo.`, 'success');
    onClose();
  };

  const handleRunNow = async () => {
    const profile = await saveChain();
    if (!profile) return;
    onClose();
    onRunProfile?.(profile);
  };

  return (
    <Modal
      open={isOpen}
      onClose={onClose}
      title="Cadeia multi-módulos"
      description="Compila os projetos em ordem e leva a versão de cada um para o pom.xml do próximo"
      size="xl"
    >
      <div className="p-5 space-y-5 select-text">
        {/* Nome do perfil e opções gerais */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <div className="md:col-span-2 space-y-1">
            <label className="text-xs font-bold text-foreground">Nome do perfil</label>
            <input
              type="text"
              value={chainName}
              onChange={(e) => setChainName(e.target.value)}
              className="w-full bg-background border border-input rounded-[10px] px-3 py-2.5 text-sm text-foreground focus:outline-hidden font-medium"
              placeholder="Ex.: Varejo (Venda, Pedido, Varejo)"
            />
          </div>

          <div className="flex flex-col justify-center gap-2 pt-4">
            <label className="flex items-center gap-2 cursor-pointer text-xs text-muted-foreground hover:text-foreground">
              <input
                type="checkbox"
                checked={createPomBackups}
                onChange={(e) => setCreatePomBackups(e.target.checked)}
                className="rounded border-border text-primary focus:ring-0"
              />
              <ShieldCheck className="w-4 h-4 text-success" />
              <span>Gerar cópia .bak do pom.xml</span>
            </label>
            <label className="flex items-center gap-2 cursor-pointer text-xs text-muted-foreground hover:text-foreground">
              <input
                type="checkbox"
                checked={installOnKaraf}
                onChange={(e) => setInstallOnKaraf(e.target.checked)}
                className="rounded border-border text-primary focus:ring-0"
              />
              <UploadCloud className="w-4 h-4 text-primary" />
              <span>Instalar a última camada no Karaf</span>
            </label>
          </div>
        </div>

        {installOnKaraf && lastPath && !karaf.isReading && (
          karaf.commands ? (
            <div className="text-xs text-muted-foreground space-y-1">
              <p>No fim, com a versão que está no projeto agora:</p>
              <code className="block font-mono text-2xs text-foreground break-all">{karaf.commands.repoCommand}</code>
              <code className="block font-mono text-2xs text-foreground break-all">{karaf.commands.installCommand}</code>
            </div>
          ) : (
            <p role="alert" className="text-xs text-warning">
              O pom.xml da última camada não informa a versão, então a cadeia não vai instalar no Karaf. Dá para acrescentar a etapa depois, em Editar perfil.
            </p>
          )
        )}

        {/* Nós da Cadeia */}
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-muted-foreground flex items-center gap-1.5">
              <GitMerge className="w-3.5 h-3.5 text-primary" /> Camadas, na ordem ({nodes.length})
            </span>
            <button
              type="button"
              onClick={handleAddNode}
              className="flex items-center gap-1 text-xs text-primary hover:text-primary/90 bg-primary/10 hover:bg-primary/20 px-2.5 py-1 rounded-lg transition-colors cursor-pointer font-semibold"
            >
              <Plus className="w-3.5 h-3.5" /> Adicionar camada
            </button>
          </div>

          <div className="space-y-2">
            {nodes.map((node, index) => {
              const isFirst = index === 0;
              const isLast = index === nodes.length - 1;

              return (
                <div key={node.id} className="space-y-2">
                  {!isFirst && (
                    <div className="flex items-center justify-center gap-2 text-2xs text-muted-foreground font-mono py-0.5">
                      <ArrowDown className="w-3.5 h-3.5 text-primary" />
                      <span>leva a versão para o pom.xml do próximo</span>
                    </div>
                  )}

                  <div className="p-3.5 rounded-xl border border-border/80 bg-card shadow-2xs flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3 flex-1 min-w-0">
                      <div className="w-7 h-7 rounded-lg bg-primary/10 text-primary flex items-center justify-center font-bold text-xs shrink-0">
                        {index + 1}
                      </div>

                      <div className="flex-1 min-w-0 space-y-1">
                        <div className="flex items-center gap-2">
                          <FolderGit2 className="w-3.5 h-3.5 text-muted-foreground" />
                          <span className="text-xs font-bold text-foreground">
                            {isFirst ? 'Primeira camada' : isLast ? 'Última camada' : `Camada ${index + 1}`}
                          </span>
                        </div>

                        <select
                          value={node.projectPath}
                          onChange={(e) => handleSelectProject(index, e.target.value)}
                          className="w-full bg-background border border-border rounded-lg px-2.5 py-1.5 text-xs text-foreground font-mono"
                        >
                          <option value="">Selecione o projeto Git local...</option>
                          {projects.map((p) => (
                            <option key={p.path} value={p.path}>
                              {p.name} ({p.path})
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => handleMoveNode(index, 'up')}
                        disabled={isFirst}
                        className="p-1 hover:bg-muted text-muted-foreground hover:text-foreground rounded disabled:opacity-30 cursor-pointer"
                        title="Subir na ordem"
                      >
                        <ChevronUp className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleMoveNode(index, 'down')}
                        disabled={isLast}
                        className="p-1 hover:bg-muted text-muted-foreground hover:text-foreground rounded disabled:opacity-30 cursor-pointer"
                        title="Descer na ordem"
                      >
                        <ChevronDown className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleRemoveNode(index)}
                        disabled={nodes.length <= 2}
                        className="p-1 hover:bg-danger/20 text-muted-foreground hover:text-danger rounded disabled:opacity-30 cursor-pointer"
                        title="Remover camada"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Rodapé de Ações */}
        <div className="pt-3 border-t border-border flex items-center justify-end gap-2">
          <button type="button" onClick={handleSaveOnly} disabled={isBusy} className={UI_BUTTON_CLASS}>
            <Save className="w-3.5 h-3.5 text-muted-foreground" />
            Salvar perfil
          </button>
          <button type="button" onClick={handleRunNow} disabled={isBusy} className={UI_PRIMARY_BUTTON_CLASS}>
            <Play className="w-3.5 h-3.5 fill-current" />
            Salvar e executar
          </button>
        </div>
      </div>
    </Modal>
  );
};
