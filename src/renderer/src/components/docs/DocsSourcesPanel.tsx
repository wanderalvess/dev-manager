import React, { useEffect, useMemo, useState } from 'react';
import { AlertTriangle, Cloud, Database, FileText, FolderOpen, GitBranch, RefreshCw, Send, Settings, Sparkles, type LucideIcon } from 'lucide-react';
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
  onOpenSettings: () => void;
  onOpenSync: () => void;
  onOpenModelHelp: () => void;
  onOpenTour: () => void;
  onOpenAiSettings?: () => void;
}

const Section: React.FC<{ title: string; action?: React.ReactNode; children: React.ReactNode }> = ({ title, action, children }) => (
  <section className="space-y-2">
    <div className="flex items-center justify-between gap-2">
      <h2 className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">{title}</h2>
      {action}
    </div>
    {children}
  </section>
);

const btn = 'inline-flex items-center gap-1.5 rounded-lg border border-border px-3 py-1.5 text-xs font-semibold text-foreground cursor-pointer hover:bg-muted/50 disabled:opacity-50';
const card = 'rounded-xl border border-border bg-card px-4 py-3';

const Dot: React.FC<{ on: boolean }> = ({ on }) => <span className={`w-2 h-2 rounded-full shrink-0 ${on ? 'bg-success' : 'bg-muted-foreground/50'}`} aria-hidden="true" />;

/** Fontes & índice: de onde vêm os documentos, como viram busca semântica e para onde o índice é publicado. */
export const DocsSourcesPanel: React.FC<DocsSourcesPanelProps> = ({
  status,
  isIndexing,
  progress,
  indexError,
  settings,
  activeLlmProvider,
  onReindex,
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

  const steps: Array<{ label: string; value: string; done: boolean }> = [
    { label: 'Coletar', value: hasIndex ? `${status!.totalFiles} arquivos` : 'nada indexado', done: hasIndex },
    { label: 'Dividir em trechos', value: hasIndex ? `${status!.totalChunks} trechos` : '—', done: hasIndex },
    {
      label: 'Vetorizar',
      value: !hasIndex ? '—' : status!.isTextOnly ? 'só busca textual' : 'modelo local',
      done: hasIndex && !status!.isTextOnly
    },
    { label: 'Índice pronto', value: hasIndex ? formatAgo(status!.lastIndexedAt) || 'pronto' : '—', done: hasIndex }
  ];

  return (
    <div className="flex-1 min-h-0 overflow-y-auto pr-1 space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="min-w-[260px] flex-1">
          <h1 className="text-lg leading-tight font-bold tracking-tight text-foreground flex items-center gap-2">
            Fontes &amp; índice
            <button type="button" onClick={onOpenTour} className="p-1 rounded text-muted-foreground hover:text-foreground hover:bg-muted cursor-pointer" title="Rever o tour guiado desta página" aria-label="Rever o tour guiado desta página">
              <Sparkles className="w-4 h-4" />
            </button>
          </h1>
          <p className="text-xs text-muted-foreground">De onde vêm os documentos e como eles viram busca. A configuração fica aqui, fora do caminho de quem só quer ler.</p>
        </div>
        <button type="button" data-tour="reindex-button" onClick={onReindex} disabled={isIndexing} className="inline-flex items-center gap-1.5 rounded-[10px] bg-primary text-primary-foreground px-4 h-10 text-sm font-medium disabled:opacity-60 cursor-pointer" title="Escanear as fontes e (re)gerar o índice de busca">
          <RefreshCw className={`w-4 h-4 ${isIndexing ? 'animate-spin' : ''}`} />
          {isIndexing ? 'Indexando...' : hasIndex ? 'Reindexar tudo' : 'Indexar documentação'}
        </button>
      </div>

      {indexError && (
        <div className="p-3.5 rounded-xl bg-destructive/10 text-foreground text-[13px] flex items-start gap-2">
          <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
          <div className="flex-1 min-w-0"><span className="font-semibold">Erro ao indexar documentação:</span> {indexError}</div>
        </div>
      )}

      <Section
        title="Fontes"
        action={
          <button type="button" data-tour="doc-settings-button" onClick={onOpenSettings} className={btn}>
            <Settings className="w-3.5 h-3.5" /> Gerenciar fontes
          </button>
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
                  <Dot on={r.enabled} /> {r.enabled ? `${r.indexedFiles} arquivo(s)` : 'desligada'}
                </div>
              </div>
            );
          })}
          <div className={`${card} flex items-center gap-3`}>
            <Database className="w-4 h-4 text-muted-foreground shrink-0" />
            <div className="min-w-0 flex-1">
              <div className="text-sm font-semibold text-foreground">Base compartilhada</div>
              <div className="text-xs text-muted-foreground truncate">{kbReady ? `APIs Java + TDN · ${kb!.baseUrl}` : 'APIs Java + TDN · ainda não conectada'}</div>
            </div>
            <div className="flex items-center gap-1.5 text-xs text-muted-foreground shrink-0"><Dot on={kbReady} /> {kbReady ? 'conectada' : 'desconectada'}</div>
            {onOpenAiSettings && <button type="button" onClick={onOpenAiSettings} className={btn}>Editar</button>}
          </div>
          {settings.docFolders.length === 0 && settings.confluenceSources.length === 0 && settings.jiraSources.length === 0 && !settings.indexProjectsDocs && (
            <p className="text-xs text-muted-foreground px-1">Nenhuma fonte local configurada. Use <strong>Gerenciar fontes</strong> para adicionar pastas, Confluence ou Jira.</p>
          )}
        </div>
      </Section>

      <Section title="Vetorização (busca semântica)">
        <div className="flex flex-wrap items-stretch gap-2">
          {steps.map((s, i) => (
            <React.Fragment key={s.label}>
              <div className={`${card} flex-1 min-w-[150px]`}>
                <div className="flex items-center gap-1.5 text-[13px] font-bold text-foreground"><Dot on={s.done} /> {s.label}</div>
                <div className="text-xs text-muted-foreground mt-1">{s.value}</div>
              </div>
              {i < steps.length - 1 && <div aria-hidden="true" className="self-center text-muted-foreground">→</div>}
            </React.Fragment>
          ))}
        </div>
        {isIndexing && progress && <DocsIndexProgressBar progress={progress} />}
        {hasIndex && status?.isTextOnly && (
          <div className="p-3.5 rounded-xl bg-warning/10 text-foreground text-[13px] flex items-center justify-between gap-2">
            <span><strong>Modo textual:</strong> a busca usa palavras-chave. Para a busca semântica por IA, instale o modelo local.</span>
            <button type="button" onClick={onOpenModelHelp} className="text-2xs underline hover:no-underline font-semibold shrink-0 cursor-pointer">Como instalar modelo offline</button>
          </div>
        )}
        {!status?.modelDownloaded && !status?.isTextOnly && (
          <div className="p-3.5 rounded-xl bg-accent text-foreground text-[13px] flex items-center justify-between gap-2">
            <span>Na primeira indexação, o modelo de embeddings (~90MB) é baixado da internet. Em redes com bloqueio, a busca textual simples funciona sozinha.</span>
            <button type="button" onClick={onOpenModelHelp} className="text-2xs underline hover:no-underline font-semibold shrink-0 cursor-pointer">Instalação manual</button>
          </div>
        )}
        <label className="flex items-center gap-2 text-[13px] text-foreground cursor-pointer w-fit">
          <input type="checkbox" checked={settings.autoReindexOnChange} onChange={(e) => void settings.handleToggleAutoReindex(e.target.checked)} />
          Reindexar sozinho quando um arquivo mudar
        </label>
      </Section>

      <Section title="IA que responde no chat">
        <div className={`${card} flex items-center gap-3`}>
          <Sparkles className="w-4 h-4 text-muted-foreground shrink-0" />
          <div className="min-w-0 flex-1 text-sm text-foreground">
            {activeLlmProvider?.enabled ? <><span className="font-semibold">{activeLlmProvider.name}</span> <span className="text-muted-foreground">· {activeLlmProvider.model}</span></> : <span className="text-muted-foreground">Nenhum provedor de IA ativo: o chat mostra só os trechos encontrados.</span>}
          </div>
          {onOpenAiSettings && <button type="button" onClick={onOpenAiSettings} className={btn}>Trocar em Configurações</button>}
        </div>
      </Section>

      <Section
        title="Publicar o índice"
        action={
          <button type="button" onClick={onOpenSync} className={btn}>
            <Send className="w-3.5 h-3.5" /> Gerenciar e enviar
          </button>
        }
      >
        {targets.length === 0 ? (
          <p className="text-xs text-muted-foreground px-1">Nenhum destino cadastrado. Cadastre uma API externa (ex.: Espaço Ágil) para enviar os trechos vetorizados.</p>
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
  );
};
