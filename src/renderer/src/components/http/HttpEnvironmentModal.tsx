import React, { useEffect, useState } from 'react';
import { Check, Copy, KeyRound, Plus, RefreshCw, Trash2 } from 'lucide-react';
import { Modal } from '../ui/Modal';
import { requestConfirm } from '../ui/confirmService';
import { api } from '../../services/apiBridge';
import { showToast } from '../ToastHost';
import { HttpEnvironment, HttpEnvironmentVariable } from '../../../../shared/types';
import { HttpEnvironmentVariablesTable } from './HttpEnvironmentVariablesTable';

interface HttpEnvironmentModalProps {
  isOpen: boolean;
  onClose: () => void;
  environments: HttpEnvironment[];
  /** Ambiente em uso nas requisições. */
  selectedEnvId: string;
  onSaveEnvironments: (envs: HttpEnvironment[]) => void;
  onSelectEnvironment: (id: string) => void;
  /** Chamado depois de um login no WinThor: o backend já gravou o TOKEN, a tela só precisa recarregar. */
  onTokenUpdated?: (token: string) => void;
  /** Variável a destacar ao abrir; é criada no ambiente em uso se ainda não existir. */
  focusVariable?: string;
}

function newId(): string {
  return Math.random().toString(36).substring(2, 9);
}

function findValue(env: HttpEnvironment, key: string): string {
  return env.variables.find((v) => v.enabled && v.key.toLowerCase() === key.toLowerCase())?.value ?? '';
}

export const HttpEnvironmentModal: React.FC<HttpEnvironmentModalProps> = ({
  isOpen,
  onClose,
  environments,
  selectedEnvId,
  onSaveEnvironments,
  onSelectEnvironment,
  onTokenUpdated,
  focusVariable
}) => {
  const [editingEnvId, setEditingEnvId] = useState<string>(selectedEnvId);
  const [isLoggingIn, setIsLoggingIn] = useState(false);

  const currentEnv = environments.find((e) => e.id === editingEnvId) || environments[0];

  useEffect(() => {
    if (!isOpen || !focusVariable || !currentEnv) return;
    if (currentEnv.variables.some((v) => v.key === focusVariable)) return;
    const added: HttpEnvironmentVariable = { id: newId(), key: focusVariable, value: '', enabled: true };
    onSaveEnvironments(
      environments.map((e) => (e.id === currentEnv.id ? { ...e, variables: [...e.variables, added] } : e))
    );
    // Roda uma vez ao abrir: cria a variável que a requisição usa e o ambiente ainda não tem.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, focusVariable]);

  if (!isOpen) return null;

  const patchEnv = (id: string, patch: Partial<HttpEnvironment>) => {
    onSaveEnvironments(environments.map((e) => (e.id === id ? { ...e, ...patch } : e)));
  };

  const handleAddEnv = () => {
    const newEnv: HttpEnvironment = {
      id: newId(),
      name: `Novo ambiente (${environments.length + 1})`,
      variables: [
        { id: newId(), key: 'host', value: 'localhost', enabled: true },
        { id: newId(), key: 'port', value: '8181', enabled: true },
        { id: newId(), key: 'LOGIN', value: 'PCADMIN', enabled: true },
        { id: newId(), key: 'SENHA', value: '', enabled: true, isSecret: true },
        { id: newId(), key: 'TOKEN', value: '', enabled: true, isSecret: true }
      ]
    };
    onSaveEnvironments([...environments, newEnv]);
    setEditingEnvId(newEnv.id);
  };

  const handleDuplicateEnv = () => {
    if (!currentEnv) return;
    const copy: HttpEnvironment = {
      id: newId(),
      name: `${currentEnv.name} (cópia)`,
      variables: currentEnv.variables.map((v) => ({ ...v, id: newId() }))
    };
    onSaveEnvironments([...environments, copy]);
    setEditingEnvId(copy.id);
  };

  const handleDeleteEnv = async (env: HttpEnvironment) => {
    const confirmed = await requestConfirm({
      title: 'Excluir ambiente',
      message: `Excluir "${env.name}" e as ${env.variables.length} variáveis dele? Não dá para desfazer.`,
      tone: 'danger'
    });
    if (!confirmed) return;
    const remaining = environments.filter((e) => e.id !== env.id);
    onSaveEnvironments(remaining);
    if (editingEnvId === env.id) setEditingEnvId(remaining[0]?.id || '');
    if (selectedEnvId === env.id) onSelectEnvironment(remaining[0]?.id || '');
  };

  const handleWinThorLogin = async () => {
    if (!currentEnv) return;
    const login = findValue(currentEnv, 'LOGIN');
    const senha = findValue(currentEnv, 'SENHA');
    if (!login || !senha) {
      showToast('Preencha as variáveis LOGIN e SENHA deste ambiente para autenticar.', 'info');
      return;
    }
    const host = findValue(currentEnv, 'host') || 'localhost';
    const port = findValue(currentEnv, 'port') || '8181';

    setIsLoggingIn(true);
    try {
      const res = await api.httpLoginWinThor({
        loginUrl: `http://${host}:${port}/winthor/autenticacao/v1/login`,
        login,
        senha,
        environmentId: currentEnv.id
      });
      if (res.success && res.accessToken) {
        showToast('Login no WinThor feito. A variável TOKEN foi atualizada.', 'success');
        onTokenUpdated?.(res.accessToken);
      } else {
        showToast(res.error || 'Falha na autenticação do WinThor.', 'error');
      }
    } catch (err: any) {
      showToast(err?.message || 'Erro inesperado ao conectar na API de autenticação.', 'error');
    } finally {
      setIsLoggingIn(false);
    }
  };

  const isInUse = currentEnv?.id === selectedEnvId;

  return (
    <Modal
      open
      onClose={onClose}
      title="Ambientes e variáveis"
      description="Cada ambiente guarda os valores que entram no lugar de {{variavel}} na URL, nos headers, no body e na autenticação. As alterações são salvas na hora."
      size="xl"
      footer={
        <button
          type="button"
          onClick={onClose}
          className="px-4 h-9 bg-primary text-primary-foreground font-medium rounded-lg text-[13px] hover:bg-primary/90 transition-colors"
        >
          Concluir
        </button>
      }
    >
      <div className="flex gap-4 h-[440px]">
        <div className="w-52 shrink-0 flex flex-col border-r border-border pr-3">
          <span className="text-xs font-medium text-muted-foreground mb-2">Ambientes</span>
          <div className="flex-1 overflow-y-auto space-y-0.5">
            {environments.map((env) => (
              <button
                key={env.id}
                type="button"
                onClick={() => setEditingEnvId(env.id)}
                className={`w-full flex items-center justify-between gap-2 px-2.5 h-8 rounded-md text-[13px] text-left transition-colors ${
                  env.id === currentEnv?.id ? 'bg-primary/10 text-primary font-medium' : 'text-foreground hover:bg-muted'
                }`}
              >
                <span className="truncate">{env.name}</span>
                {env.id === selectedEnvId && (
                  <span className="shrink-0 px-1.5 py-0.5 rounded bg-success/15 text-success text-[11px] font-medium">em uso</span>
                )}
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={handleAddEnv}
            className="mt-2 flex items-center justify-center gap-1.5 h-8 border border-border rounded-lg text-[13px] font-medium text-foreground hover:bg-muted transition-colors"
          >
            <Plus className="w-3.5 h-3.5 text-primary" />
            <span>Novo ambiente</span>
          </button>
        </div>

        {currentEnv && (
          <div className="flex-1 min-w-0 flex flex-col gap-3">
            <div className="flex items-center gap-2">
              <input
                type="text"
                value={currentEnv.name}
                onChange={(e) => patchEnv(currentEnv.id, { name: e.target.value })}
                aria-label="Nome do ambiente"
                className="flex-1 min-w-0 h-9 px-2.5 bg-background border border-input rounded-lg text-sm font-semibold text-foreground focus:outline-none focus:ring-2 focus:ring-ring"
              />
              {isInUse ? (
                <span className="flex items-center gap-1 px-2.5 h-9 rounded-lg bg-success/10 text-success text-[13px] font-medium">
                  <Check className="w-3.5 h-3.5" />
                  Em uso
                </span>
              ) : (
                <button
                  type="button"
                  onClick={() => onSelectEnvironment(currentEnv.id)}
                  className="px-3 h-9 border border-border rounded-lg text-[13px] font-medium text-foreground hover:bg-muted transition-colors"
                >
                  Usar este ambiente
                </button>
              )}
              <button
                type="button"
                onClick={handleDuplicateEnv}
                className="p-2.5 border border-border rounded-lg text-muted-foreground hover:text-foreground hover:bg-muted transition-colors"
                title="Duplicar ambiente"
                aria-label={`Duplicar o ambiente ${currentEnv.name}`}
              >
                <Copy className="w-3.5 h-3.5" />
              </button>
              {environments.length > 1 && (
                <button
                  type="button"
                  onClick={() => handleDeleteEnv(currentEnv)}
                  className="p-2.5 border border-border rounded-lg text-muted-foreground hover:text-danger hover:bg-muted transition-colors"
                  title="Excluir ambiente"
                  aria-label={`Excluir o ambiente ${currentEnv.name}`}
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            <HttpEnvironmentVariablesTable
              key={currentEnv.id}
              variables={currentEnv.variables}
              onChange={(variables) => patchEnv(currentEnv.id, { variables })}
              focusKey={isInUse ? focusVariable : undefined}
            />

            <div className="flex items-center justify-between gap-3 px-3 py-2.5 rounded-lg bg-muted/40 border border-border">
              <p className="text-xs text-muted-foreground leading-relaxed">
                <strong className="text-foreground font-medium">Token do WinThor:</strong> faz login com{' '}
                <code className="font-mono text-foreground">LOGIN</code> e <code className="font-mono text-foreground">SENHA</code> em{' '}
                <code className="font-mono text-foreground">host:port</code> e grava o resultado em{' '}
                <code className="font-mono text-foreground">TOKEN</code>.
              </p>
              <button
                type="button"
                onClick={handleWinThorLogin}
                disabled={isLoggingIn}
                className="shrink-0 flex items-center gap-1.5 px-3 h-8 border border-border bg-card rounded-lg text-[13px] font-medium text-foreground hover:bg-muted disabled:opacity-50 transition-colors"
              >
                {isLoggingIn ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <KeyRound className="w-3.5 h-3.5 text-primary" />}
                <span>{isLoggingIn ? 'Autenticando...' : 'Obter token'}</span>
              </button>
            </div>
          </div>
        )}
      </div>
    </Modal>
  );
};
