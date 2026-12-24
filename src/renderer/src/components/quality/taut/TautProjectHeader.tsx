import React from 'react';
import { RefreshCw, AlertTriangle, CheckCircle2, Database, FolderSearch, Loader2, Settings } from 'lucide-react';
import type { TautProjectStatus, TautSpecSummary } from '../../../../../shared/types';
import { describeTautProject } from '../../../utils/tautPanelUtils';
import { settingsPath } from '../../../utils/settingsPath';
import { IconButton } from '../../ui/IconButton';
import { EmptyState, LoadState, UI_BUTTON_CLASS, UI_PRIMARY_BUTTON_CLASS } from '../../ui/LoadState';

interface TautProjectHeaderProps {
  projectStatus: TautProjectStatus | null;
  specs: TautSpecSummary[];
  loading: boolean;
  loadError: string | null;
  /** O resto da tela não aparece: o problema ocupa o lugar dela, no centro, em vez de uma faixa sobre o vazio. */
  blocking: boolean;
  syncingEnv: boolean;
  onSyncEnv: () => void;
  onReload: () => void;
  onNavigateToSettings?: () => void;
}

/** Estado do projeto Cypress em uma linha, com o próximo passo ao lado. */
export const TautProjectHeader: React.FC<TautProjectHeaderProps> = ({
  projectStatus,
  specs,
  loading,
  loadError,
  blocking,
  syncingEnv,
  onSyncEnv,
  onReload,
  onNavigateToSettings
}) => {
  const failed = !!loadError;
  const found = !failed && !!projectStatus?.exists;
  const notFound = !failed && projectStatus !== null && !projectStatus.exists;
  const title = failed ? 'Não foi possível ler o projeto' : found ? 'Projeto encontrado' : notFound ? 'Projeto não encontrado' : 'Procurando o projeto…';
  const detail = failed
    ? loadError
    : notFound
      ? `${projectStatus.projectPath ? `${projectStatus.projectPath} não existe. ` : ''}Informe a pasta em ${settingsPath('quality')}.`
      : found
        ? describeTautProject(projectStatus, specs).join(' · ')
        : '';

  if (blocking && failed) {
    return <LoadState className="flex-1" loading={loading} error={loadError} errorTitle={title} onRetry={onReload} />;
  }
  if (blocking && notFound) {
    return (
      <EmptyState
        className="flex-1"
        icon={FolderSearch}
        title={title}
        description={<span className="break-words">{detail}</span>}
        action={
          <>
            {onNavigateToSettings && (
              <button type="button" onClick={onNavigateToSettings} className={UI_PRIMARY_BUTTON_CLASS}>
                <Settings className="w-3.5 h-3.5" />
                Informar a pasta
              </button>
            )}
            <button type="button" onClick={onReload} disabled={loading} className={UI_BUTTON_CLASS}>
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              Procurar de novo
            </button>
          </>
        }
      />
    );
  }

  return (
    <div
      role={failed ? 'alert' : undefined}
      className={`rounded-lg border px-3 py-2 flex flex-wrap items-center gap-x-3 gap-y-2 ${failed ? 'border-danger/40 bg-danger/10' : notFound ? 'border-warning/40 bg-warning/10' : 'border-border bg-card'}`}
    >
      {found ? (
        <CheckCircle2 className="w-4 h-4 text-success shrink-0" aria-hidden="true" />
      ) : failed || notFound ? (
        <AlertTriangle className={`w-4 h-4 shrink-0 ${failed ? 'text-danger' : 'text-warning'}`} aria-hidden="true" />
      ) : (
        <Loader2 className="w-4 h-4 animate-spin text-muted-foreground shrink-0" aria-hidden="true" />
      )}
      <span className="text-sm font-semibold text-foreground">{title}</span>
      <span className="text-xs text-muted-foreground min-w-0 flex-1 basis-80 break-words">{detail}</span>

      <div className="flex items-center gap-2">
        {failed && (
          <button type="button" onClick={onReload} disabled={loading} className={UI_BUTTON_CLASS}>
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            Tentar de novo
          </button>
        )}
        {onNavigateToSettings && (notFound || found) && (
          <button type="button" onClick={onNavigateToSettings} className={notFound ? UI_PRIMARY_BUTTON_CLASS : UI_BUTTON_CLASS}>
            <Settings className="w-3.5 h-3.5" />
            Mudar pasta
          </button>
        )}
        {found && (
          <button
            type="button"
            onClick={onSyncEnv}
            disabled={syncingEnv}
            className={UI_BUTTON_CLASS}
            title="Grava no .env do projeto o usuário, a senha e o endereço da primeira conexão Oracle do Hub, e o endereço do WTA"
          >
            <Database className={`w-3.5 h-3.5 ${syncingEnv ? 'animate-pulse' : ''}`} />
            {syncingEnv ? 'Atualizando...' : 'Atualizar .env'}
          </button>
        )}
        {!failed && (
          <IconButton label="Ler o projeto de novo" icon={<RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />} disabled={loading} onClick={onReload} />
        )}
      </div>
    </div>
  );
};
