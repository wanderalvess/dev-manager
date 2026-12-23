import React, { Suspense, lazy, useState } from 'react';
import { Globe } from 'lucide-react';
import { useHttpClientState } from '../hooks/http/useHttpClientState';
import { HttpSidebar } from '../components/http/HttpSidebar';
import { HttpRequestBar } from '../components/http/HttpRequestBar';
import { HttpResolvedUrl } from '../components/http/HttpResolvedUrl';
import { HttpEnvironmentBar } from '../components/http/HttpEnvironmentBar';
import { HttpRequestEditorTabs } from '../components/http/HttpRequestEditorTabs';
import { HttpResponseViewer } from '../components/http/HttpResponseViewer';
import { HttpEnvironmentModal } from '../components/http/HttpEnvironmentModal';
import { HttpImportPostmanModal } from '../components/http/HttpImportPostmanModal';
import { HttpCurlModal } from '../components/http/HttpCurlModal';
import { HttpAiDiagnosticModal } from '../components/http/HttpAiDiagnosticModal';

// Sob demanda: o leitor de YAML e o preview só carregam quando a pessoa abre o editor.
const SwaggerEditorView = lazy(() =>
  import('../components/http/swagger/SwaggerEditorView').then((m) => ({ default: m.SwaggerEditorView }))
);

type ApiStudioView = 'requests' | 'swagger';

const VIEWS: Array<{ id: ApiStudioView; label: string }> = [
  { id: 'requests', label: 'Requisições' },
  { id: 'swagger', label: 'Editor Swagger' }
];

interface HttpClientPageProps {
  onNavigateToSettings?: () => void;
  onNavigateToQaRegression?: (rawJson: string) => void;
  settingsVersion?: number;
  isActive?: boolean;
}

export const HttpClientPage: React.FC<HttpClientPageProps> = ({
  onNavigateToQaRegression
}) => {
  const state = useHttpClientState();
  const [view, setView] = useState<ApiStudioView>('requests');
  // Depois de aberto o editor fica montado: trocar de visão não perde respostas nem autorização.
  const [hasOpenedSwagger, setHasOpenedSwagger] = useState(false);

  return (
    <div className="flex flex-col h-full w-full overflow-hidden bg-background">
      {/* Topo / Header do Módulo */}
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 px-5 py-3 bg-card border-b border-border select-none">
        <div className="flex flex-1 basis-64 items-center gap-2.5 min-w-0">
          <Globe className="w-5 h-5 shrink-0 text-muted-foreground" />
          <div className="min-w-0">
            <h1 className="text-xl font-semibold text-foreground tracking-tight leading-tight whitespace-nowrap">API Studio</h1>
            <p className="text-[13px] text-muted-foreground truncate">
              Teste de APIs REST WinThor/Karaf com coleções, variáveis por ambiente e token automático.
            </p>
          </div>
        </div>
        <div className="flex items-center gap-3">
          <div role="tablist" aria-label="Visões do API Studio" className="flex rounded-lg border border-border p-0.5">
            {VIEWS.map((item) => (
              <button
                key={item.id}
                type="button"
                role="tab"
                aria-selected={view === item.id}
                onClick={() => {
                  setView(item.id);
                  if (item.id === 'swagger') setHasOpenedSwagger(true);
                }}
                className={`whitespace-nowrap rounded-md px-3 py-1 text-xs font-semibold transition-colors cursor-pointer ${view === item.id ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:text-foreground'}`}
              >
                {item.label}
              </button>
            ))}
          </div>
          <HttpEnvironmentBar
            environments={state.environments}
            selectedEnvId={state.selectedEnvId}
            onSelectEnv={state.setSelectedEnvId}
            onOpenVariables={() => state.openEnvModal()}
          />
        </div>
      </div>

      {hasOpenedSwagger && (
        <div className={view === 'swagger' ? 'flex-1 min-h-0' : 'hidden'}>
          <Suspense fallback={<p className="p-4 text-xs text-muted-foreground">Carregando o editor...</p>}>
            <SwaggerEditorView
              environment={{ variables: state.environmentVariables, name: state.currentEnv?.name, activeToken: state.activeToken }}
            />
          </Suspense>
        </div>
      )}

      {/* Conteúdo Principal Dividido: Sidebar vs Workspace */}
      <div className={view === 'requests' ? 'flex-1 flex overflow-hidden' : 'hidden'}>
        {/* Sidebar Esquerda: Coleções, Pastas e Ambientes */}
        <HttpSidebar
          collections={state.collections}
          onOpenImportModal={() => state.setIsImportModalOpen(true)}
          activeRequestId={state.currentRequest.id}
          onSelectRequest={state.setCurrentRequest}
          onNewRequest={state.handleNewRequest}
          onNewCollection={() => state.setIsImportModalOpen(true)}
          onDeleteRequest={state.handleDeleteRequest}
          onDeleteCollection={state.handleDeleteCollection}
          onRestoreHistory={state.handleRestoreHistory}
          onClearHistory={state.handleClearHistory}
          history={state.history}
        />

        {/* Workspace Central */}
        <div className="flex-1 flex flex-col overflow-hidden">
          {/* Barra de Requisição: Método, URL e Botão Enviar */}
          <HttpRequestBar
            name={state.currentRequest.name}
            setName={(name) => state.setCurrentRequest({ ...state.currentRequest, name })}
            collectionName={state.currentCollection?.name}
            method={state.currentRequest.method}
            setMethod={(method) => state.setCurrentRequest({ ...state.currentRequest, method })}
            url={state.currentRequest.url}
            setUrl={(url) => state.setCurrentRequest({ ...state.currentRequest, url })}
            onSend={state.handleExecute}
            onSave={state.handleSaveRequest}
            onOpenCurlModal={(mode) => {
              state.setCurlModalMode(mode);
              state.setIsCurlModalOpen(true);
            }}
            isLoading={state.isLoading}
          >
            <HttpResolvedUrl
              request={state.currentRequest}
              variables={state.environmentVariables}
              environmentName={state.currentEnv?.name}
              onOpenVariables={state.openEnvModal}
            />
          </HttpRequestBar>

          {/* Painéis: Editor de Parâmetros/Body vs Visualizador de Resposta */}
          <div className="flex-1 flex flex-col overflow-hidden">
            {/* Editor de Requisição */}
            <div className="flex-1 flex flex-col overflow-hidden min-h-[200px] basis-1/2">
              <HttpRequestEditorTabs
                request={state.currentRequest}
                onRequestChange={state.setCurrentRequest}
                activeToken={state.activeToken}
                onLoginWinThorPrompt={() => state.openEnvModal('TOKEN')}
              />
            </div>

            {/* Visualizador de Resposta */}
            <div className="flex-1 flex flex-col overflow-hidden min-h-[200px] basis-1/2">
              <HttpResponseViewer
                response={state.response}
                isLoading={state.isLoading}
                onSendToQaRegression={onNavigateToQaRegression}
                onUpdateActiveToken={state.handleUpdateActiveToken}
                onOpenAiDiagnostic={() => state.setIsAiModalOpen(true)}
                onOpenVariables={() => state.openEnvModal('host')}
              />
            </div>
          </div>
        </div>
      </div>

      {/* Modais Globais do Módulo */}
      {/* Montado só enquanto aberto: assim ele sempre parte do ambiente em uso naquele momento */}
      {state.isEnvModalOpen && (
        <HttpEnvironmentModal
          isOpen
          onClose={() => state.setIsEnvModalOpen(false)}
          environments={state.environments}
          selectedEnvId={state.currentEnv?.id || ''}
          onSaveEnvironments={state.handleSaveEnvironments}
          onSelectEnvironment={state.setSelectedEnvId}
          onTokenUpdated={() => state.loadData()}
          focusVariable={state.envModalFocusVariable}
        />
      )}

      <HttpImportPostmanModal
        isOpen={state.isImportModalOpen}
        onClose={() => state.setIsImportModalOpen(false)}
        onImportSuccess={state.handleImportSuccess}
      />

      <HttpCurlModal
        isOpen={state.isCurlModalOpen}
        onClose={() => state.setIsCurlModalOpen(false)}
        mode={state.curlModalMode}
        currentRequest={state.currentRequest}
        activeToken={state.activeToken}
        onImportSuccess={state.handleImportCurl}
      />

      {state.response && (
        <HttpAiDiagnosticModal
          isOpen={state.isAiModalOpen}
          onClose={() => state.setIsAiModalOpen(false)}
          request={state.currentRequest}
          response={state.response}
        />
      )}
    </div>
  );
};
