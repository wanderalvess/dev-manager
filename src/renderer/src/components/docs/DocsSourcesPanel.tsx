import React, { useEffect, useMemo, useState } from 'react';
import { AlertTriangle, Cloud, Database, FileText, FolderOpen, FolderPlus, GitBranch, RefreshCw, Send, Settings, Sparkles, type LucideIcon } from 'lucide-react';
import type { KbStatus } from '../../../../main/services/kb/KnowledgeBaseService';
import type { DocsIndexProgress, DocsIndexStatus, DocSyncTargetConfig, LlmProviderConfig } from '../../../../shared/types';
import { buildSourceRows, formatAgo, SOURCE_KIND_LABEL, type SourceKind } from '../../utils/docsSourcesView';
import { DocsIndexProgressBar } from './DocsIndexProgressBar';
import type { useDocsSettings } from '../../hooks/docs/useDocsSettings';

const KIND_ICON: Record<SourceKind, LucideIcon> = { folder: FolderOpen, git: GitBranch, confluence: FileText, jira: FileText };

interface DocsSourcesPanelProps {
  status: DocsIndexStatus | null;
  isIndexing: boolean;
  progress: DocsIndexProgress | null;
  indexError: string | null;
  settings: ReturnType<typeof useDocsSettings>;
  activeLlmProvider: LlmProviderConfig | undefined;
  onReindex: () => void;
  onAddFolder: () => void;
  onOpenSettings: () => void;
  onOpenSync: () => void;
  onOpenModelHelp: () => void;
  onOpenTour: () => void;
  onOpenAiSettings?: () => void;
}

const Section: React.FC<{ title: string; action?: React.ReactNode; children: React.ReactNode }> = ({ title, action, children }) => (
  <section className="space-y-2">
    <div className="flex items-center justify-between gap-2">
      <h2 className="text-2xs font-bold uppercase tracking-wider text-muted-foreground">{title}</h2>
      {action}
    </div>
    {children}
  </section>
);

const btn = 'inline-flex items-center gap-1.5 rounded-lg border border-border px-3 py-1.5 text-xs font-semibold text-foreground cursor-pointer hover:bg-muted/50 disabled:opacity-50';
const card = 'rounded-xl border border-border bg-card px-4 py-3';

const Dot: React.FC<{ on: boolean }> = ({ on }) => <span className={`w-2 h-2 rounded-full shrink-0 ${on ? 'bg-success' : 'bg-muted-foreground/50'}`} aria-hidden="true" />;

/** Configurar: de onde vêm os documentos, como a busca funciona e qual IA responde. */
export const DocsSourcesPanel: React.FC<DocsSourcesPanelProps> = ({
  status,
  isIndexing,
  progress,
  indexError,
  settings,
  activeLlmProvider,
  onReindex,
  onAddFolder,
  onOpenSettings,
  onOpenSync,
  onOpenModelHelp,
  onOpenTour,
  onOpenAiSettings
}) => {
  const [kb, setKb] = useState<KbStatus | null>(null);
  useEffect(() => {
    window.electronAPI.kbStatus().then(setKb).catch(() => setKb(null));
  }, []);

  const hasIndex = !!status && status.totalChunks > 0;
  const rows = useMemo(
    () =>
      buildSourceRows({
        docFolders: settings.docFolders,
        indexProjectsDocs: settings.indexProjectsDocs,
        confluenceSources: settings.confluenceSources,
        jiraSources: settings.jiraSources,
        files: status?.files ?? []
      }),
    [settings.docFolders, settings.indexProjectsDocs, settings.confluenceSources, settings.jiraSources, status?.files]
  );
  const kbReady = !!kb && kb.enabled && kb.configured;
  const targets: DocSyncTargetConfig[] = settings.syncTargets;

  const details: Array<{ label: string; value: string }> = [
    { label: 'Documentos', value: hasIndex ? String(status!.totalFiles) : 'nenhum' },
    { label: 'Trechos', value: hasIndex ? String(status!.totalChunks) : 'nenhum' },
    { label: 'Modelo de busca', value: status?.isTextOnly ? 'nenhum (só palavras)' : status?.modelDownloaded ? 'instalado neste computador' : 'ainda não baixado' },
    { label: 'Última atualização', value: hasIndex ? formatAgo(status!.lastIndexedAt) || 'pronta' : 'nunca' }
  ];

  return (
    <div className="flex-1 min-h-0 overflow-y-auto pr-1 space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="min-w-[260px] flex-1">
          <h1 className="text-lg leading-tight font-bold tracking-tight text-foreground flex items-center gap-2">
            Configurar
            <button type="button" onClick={onOpenTour} className="p-1 rounded text-muted-foreground hover:text-foreground hover:bg-muted cursor-pointer" title="Rever o tour guiado desta página" aria-label="Rever o tour guiado desta página">
              <Sparkles className="w-4 h-4" />
            </button>
          </h1>
          <p className="text-xs text-muted-foreground">De onde vêm os documentos, como a busca funciona e qual IA responde.</p>
        </div>
        <button type="button" data-tour="reindex-button" onClick={onReindex} disabled={isIndexing} className="inline-flex items-center gap-1.5 rounded-[10px] bg-primary text-primary-foreground px-4 h-10 text-sm font-medium disabled:opacity-60 cursor-pointer" title="Procurar arquivos novos, alterados ou apagados em todas as fontes">
          <RefreshCw className={`w-4 h-4 ${isIndexing ? 'animate-spin' : ''}`} />
          {isIndexing ? 'Atualizando…' : hasIndex ? 'Atualizar documentos' : 'Preparar documentos'}
        </button>
      </div>

      {indexError && (
        <div className="p-3.5 rounded-xl bg-destructive/10 text-foreground text-xs flex items-start gap-2">
          <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
          <div className="flex-1 min-w-0"><span className="font-semibold">Não foi possível atualizar os documentos:</span> {indexError}</div>
        </div>
      )}

      <div className="grid items-start gap-x-6 gap-y-6 xl:grid-cols-[3fr_2fr]">
        <div className="min-w-0 space-y-6">
          <Section
            title="Meus documentos"
            action={
              <div className="flex flex-wrap gap-2">
                <button type="button" onClick={onAddFolder} disabled={isIndexing || settings.isAddingFolder} className={btn}>
                  <FolderPlus className="w-3.5 h-3.5" /> Adicionar pasta
                </button>
                <button type="button" data-tour="doc-settings-button" onClick={onOpenSettings} className={btn}>
                  <Settings className="w-3.5 h-3.5" /> Gerenciar fontes
                </button>
              </div>
            }
          >
            <div className="space-y-2">
              {rows.map((r) => {
                const Icon = KIND_ICON[r.kind];
                return (
                  <div key={r.id} className={`${card} flex items-center gap-3`}>
                    <Icon className="w-4 h-4 text-muted-foreground shrink-0" />
                    <div className="min-w-0 flex-1">
                      <div className="text-sm font-semibold text-foreground truncate">{r.title}</div>
                      <div className="text-xs text-muted-foreground truncate" title={r.detail}>{SOURCE_KIND_LABEL[r.kind]}{r.detail ? ` · ${r.detail}` : ''}</div>
                    </div>
                    <div className="flex items-center gap-1.5 text-xs text-muted-foreground shrink-0">
                      <Dot on={r.enabled} /> {r.enabled ? `${r.indexedFiles} ${r.indexedFiles === 1 ? 'documento' : 'documentos'}` : 'desligada'}
                    </div>
                  </div>
                );
              })}
              {settings.docFolders.length === 0 && settings.confluenceSources.length === 0 && settings.jiraSources.length === 0 && !settings.indexProjectsDocs && (
                <p className="text-xs text-muted-foreground px-1">Nenhuma fonte ainda. Adicione uma pasta aqui; Confluence, Jira e projetos Git ficam em <strong>Gerenciar fontes</strong>.</p>
              )}
            </div>
          </Section>
          <Section
            title="Enviar para outro sistema"
            action={
              <button type="button" onClick={onOpenSync} className={btn}>
                <Send className="w-3.5 h-3.5" /> Gerenciar e enviar
              </button>
            }
          >
            {targets.length === 0 ? (
              <p className="text-xs text-muted-foreground px-1">Nenhum destino cadastrado. Serve para mandar os documentos já preparados a outra API, como a do Espaço Ágil.</p>
            ) : (
              <div className="space-y-2">
                {targets.map((t) => (
                  <div key={t.id} className={`${card} flex items-center gap-3`}>
                    <Cloud className="w-4 h-4 text-muted-foreground shrink-0" />
                    <div className="min-w-0 flex-1">
                      <div className="text-sm font-semibold text-foreground truncate">{t.name}</div>
                      <div className="text-xs text-muted-foreground truncate">{t.lastSyncedAt ? `último envio ${formatAgo(t.lastSyncedAt) || t.lastSyncedAt}` : 'nunca enviado'}</div>
                    </div>
                    <div className="flex items-center gap-1.5 text-xs text-muted-foreground shrink-0"><Dot on={t.enabled} /> {t.enabled ? 'ativo' : 'desligado'}</div>
                  </div>
                ))}
              </div>
            )}
          </Section>
        </div>
        <div className="min-w-0 space-y-6">
          <Section title="Busca">
            <div className={`${card} space-y-3`}>
              <div>
                <div className="text-sm font-semibold text-foreground">{status?.isTextOnly ? 'Busca por palavras' : 'Busca por sentido'}</div>
                <p className="text-xs text-muted-foreground">
                  {status?.isTextOnly
                    ? 'Acha só o que tem as mesmas palavras. Com o modelo instalado, acha também o que quer dizer a mesma coisa.'
                    : status?.modelDownloaded
                      ? 'Acha o que quer dizer a mesma coisa, mesmo com outras palavras. Roda neste computador.'
                      : 'Na primeira vez, o Hub baixa cerca de 90 MB. Se a rede bloquear, a busca por palavras funciona sozinha.'}
                </p>
                {(status?.isTextOnly || !status?.modelDownloaded) && (
                  <button type="button" onClick={onOpenModelHelp} className="mt-1 text-xs font-semibold text-primary hover:underline cursor-pointer">Instalar o modelo manualmente</button>
                )}
              </div>
              <label className="flex items-center gap-2 text-xs text-foreground cursor-pointer w-fit">
                <input type="checkbox" checked={settings.autoReindexOnChange} onChange={(e) => void settings.handleToggleAutoReindex(e.target.checked)} />
                Atualizar sozinho quando um arquivo mudar
              </label>
              {isIndexing && progress && <DocsIndexProgressBar progress={progress} />}
              <details className="text-xs">
                <summary className="cursor-pointer text-muted-foreground">Detalhes</summary>
                <dl className="mt-2 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1">
                  {details.map((d) => (
                    <React.Fragment key={d.label}>
                      <dt className="text-muted-foreground">{d.label}</dt>
                      <dd className="text-foreground">{d.value}</dd>
                    </React.Fragment>
                  ))}
                </dl>
              </details>
            </div>
          </Section>
          <Section title="IA que responde">
            <div className={`${card} flex items-center gap-3`}>
              <Sparkles className="w-4 h-4 text-muted-foreground shrink-0" />
              <div className="min-w-0 flex-1 text-sm text-foreground">
                {activeLlmProvider?.enabled ? <><span className="font-semibold">{activeLlmProvider.name}</span> <span className="text-muted-foreground">· {activeLlmProvider.model}</span></> : <span className="text-muted-foreground">Nenhuma IA ligada: Perguntar mostra só os trechos encontrados.</span>}
              </div>
              {onOpenAiSettings && <button type="button" onClick={onOpenAiSettings} className={btn}>{activeLlmProvider?.enabled ? 'Trocar' : 'Escolher'}</button>}
            </div>
          </Section>
          <Section title="Base compartilhada">
              <div className={`${card} flex items-center gap-3`}>
                <Database className="w-4 h-4 text-muted-foreground shrink-0" />
                <div className="min-w-0 flex-1">
                  <div className="text-sm font-semibold text-foreground">APIs Java + TDN</div>
                  <div className="text-xs text-muted-foreground break-words">{kbReady ? kb!.baseUrl : 'A documentação do time, guardada no servidor'}</div>
                </div>
                <div className="flex items-center gap-1.5 text-xs text-muted-foreground shrink-0"><Dot on={kbReady} /> {kbReady ? 'conectada' : 'desconectada'}</div>
                {onOpenAiSettings && <button type="button" onClick={onOpenAiSettings} className={btn}>{kbReady ? 'Editar' : 'Conectar'}</button>}
              </div>
          </Section>
        </div>
      </div>
    </div>
  );
};
