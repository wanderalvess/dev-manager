import React, { useMemo } from 'react';
import { AlertTriangle, FolderOpen, Loader2, Play } from 'lucide-react';
import type { LlmProviderConfig } from '../../../../shared/types';
import type { KbGeneratedDoc } from '../../../../shared/knowledgeBaseTypes';
import { OTHER_PROJECT, type useCodeDocs } from '../../hooks/docs/useCodeDocs';
import { countByDocStatus, describeStatusCounts, DOC_STATUS_LABEL, folderName } from '../../utils/codeDocsView';
import { settingsPath } from '../../utils/settingsPath';
import { SECTION_TITLE_CLASS } from '../ui/PageHeader';
import { CodeDocsSkillsHint } from './CodeDocsSkillsHint';
import { DocsReviewPane } from './DocsReviewPane';
import { OpenWikiBanner } from './OpenWikiBanner';
import type { DocsSection } from '../../utils/docsAreas';

const STEPS = ['Escolher projeto', 'Ler ou mapear', 'Revisar', 'Publicar'];

const STATUS_TONE: Record<KbGeneratedDoc['status'], string> = {
  new: 'bg-success/10 text-success',
  changed: 'bg-warning/10 text-warning',
  same: 'bg-muted text-muted-foreground',
  unknown: 'bg-muted text-muted-foreground'
};

/**
 * A partir do código: usa a pasta `openwiki/` que a esteira de CI gera no repositório; sem ela, mapeia os controllers Spring
 * (um rascunho por endpoint) ou importa uma pasta de Markdown pronto. Tudo passa pela revisão antes de publicar.
 */
interface DocsGeneratePanelProps {
  /** Mantido pela página, para o trabalho sobreviver à troca de área. */
  codeDocs: ReturnType<typeof useCodeDocs>;
  onGo: (section: DocsSection) => void;
  onNavigateToSettings?: () => void;
  /** Provedor de IA ativo do Hub; sem ele, o painel sugere as skills do Claude para gerar a documentação. */
  activeLlmProvider?: LlmProviderConfig;
}

export const DocsGeneratePanel: React.FC<DocsGeneratePanelProps> = ({ codeDocs, onGo, onNavigateToSettings, activeLlmProvider }) => {
  const {
    projects, choice, setChoice, customPath, projectPath, module, setModule, openWiki, scan, selected, previewId, setPreviewId, edited, editing,
    busy, error, published, imported, pickFolder, runScan, runFolder, runImportFolder, publish, importNow
  } = codeDocs;

  const preview = scan?.docs.find((d) => d.id === previewId) ?? null;
  const counts = useMemo(() => countByDocStatus(scan?.docs ?? []), [scan]);
  const step = published ? 4 : scan ? 3 : (busy === 'scan' || busy === 'folder') ? 2 : projectPath ? 1 : 0;

  const field = 'h-9 rounded-lg border border-border bg-card px-3 text-xs text-foreground outline-none focus:border-primary';

  return (
    <div className="@container flex-1 min-h-0 flex flex-col gap-3 overflow-y-auto pr-1">
      <div className="shrink-0">
        <h2 className={SECTION_TITLE_CLASS}>Documentar a partir do código</h2>
        <p className="text-xs text-muted-foreground">
          Escolha um projeto. O Hub usa a documentação que já existe nele ou monta um rascunho por endpoint Java. Nada é publicado sem você revisar.
        </p>
      </div>

      <ol className="shrink-0 flex flex-wrap items-center gap-x-5 gap-y-1 rounded-xl border border-border bg-card px-4 py-2.5 text-xs" aria-label="Etapas">
        {STEPS.map((label, i) => {
          const state = i < step ? 'done' : i === step ? 'now' : 'next';
          return (
            <li key={label} className={`flex items-center gap-2 font-semibold ${state === 'next' ? 'text-muted-foreground' : 'text-foreground'}`}>
              <span className={`w-5 h-5 rounded-full border text-2xs flex items-center justify-center ${state === 'done' ? 'border-success text-success' : state === 'now' ? 'border-primary text-primary' : 'border-border'}`}>
                {state === 'done' ? '✓' : i + 1}
              </span>
              {label}
            </li>
          );
        })}
      </ol>

      <div className="shrink-0 flex flex-wrap items-end gap-3">
        <label className="flex flex-col gap-1 text-2xs text-muted-foreground">
          Projeto
          <select aria-label="Projeto" value={choice} onChange={(e) => setChoice(e.target.value)} className={`${field} min-w-[220px]`}>
            <option value="">Escolha um projeto…</option>
            {projects.map((p) => (
              <option key={p.path} value={p.path}>{p.name}</option>
            ))}
            <option value={OTHER_PROJECT}>Outra pasta…</option>
          </select>
        </label>
        {choice === OTHER_PROJECT && (
          <button type="button" onClick={() => void pickFolder()} title={customPath || undefined} aria-label={customPath ? `Pasta do projeto: ${customPath}` : 'Escolher pasta'} className="h-9 max-w-[360px] inline-flex items-center gap-1.5 rounded-lg border border-border px-3 text-xs font-semibold text-foreground cursor-pointer">
            <FolderOpen className="w-3.5 h-3.5 shrink-0" /> <span className="truncate">{customPath ? folderName(customPath) : 'Escolher pasta'}</span>
          </button>
        )}
        <label className="flex flex-col gap-1 text-2xs text-muted-foreground">
          Módulo (opcional)
          <input aria-label="Módulo" value={module} onChange={(e) => setModule(e.target.value)} placeholder="nome da pasta do projeto" className={`${field} w-56`} />
        </label>
      </div>

      {openWiki && scan?.source !== 'openwiki' && (
        <OpenWikiBanner info={openWiki} busy={busy === 'folder'} disabled={busy !== null} onUse={() => void runFolder(openWiki.path)} />
      )}

      <div className="shrink-0 flex flex-wrap items-end gap-3">
        <button type="button" onClick={() => void runScan()} disabled={!projectPath || busy !== null} className={`h-9 inline-flex items-center gap-1.5 rounded-lg px-4 text-xs font-semibold disabled:opacity-50 cursor-pointer ${openWiki ? 'border border-border text-foreground' : 'bg-primary text-primary-foreground'}`}>
          {busy === 'scan' ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Play className="w-3.5 h-3.5" />} Mapear projeto
        </button>
        <button type="button" onClick={() => void runImportFolder()} disabled={busy !== null} title="Importa Markdown já pronto, como a saída das skills map-java-project e map-delphi-project" className="h-9 inline-flex items-center gap-1.5 rounded-lg border border-border px-4 text-xs font-semibold text-foreground disabled:opacity-50 cursor-pointer">
          {busy === 'folder' ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <FolderOpen className="w-3.5 h-3.5" />} Importar pasta de documentos…
        </button>
      </div>

      {!openWiki && !activeLlmProvider?.enabled && <CodeDocsSkillsHint projectPath={projectPath} reason="no-ai" onNavigateToSettings={onNavigateToSettings} />}

      {error && (
        <div className="shrink-0 rounded-xl border border-destructive/40 bg-destructive/5 px-4 py-3 text-xs text-destructive flex items-start gap-2">
          <AlertTriangle className="w-4 h-4 shrink-0" />
          <span>
            {error}{' '}
            {/prompt-hub/i.test(error) && onNavigateToSettings && (
              <button type="button" onClick={onNavigateToSettings} className="font-semibold underline cursor-pointer">Abrir {settingsPath('ai')}</button>
            )}
          </span>
        </div>
      )}

      {scan && scan.docs.length === 0 && (
        <>
          <div className="shrink-0 rounded-xl border border-border bg-card px-4 py-3 text-xs text-muted-foreground">
            {scan.kind === 'folder' ? (
              <>Nenhum documento .md ou .txt com conteúdo encontrado nessa pasta.</>
            ) : (
              <>Nenhum endpoint encontrado em {scan.javaFiles} arquivo(s) Java. O mapeamento lê classes com <code className="font-mono">@RestController</code> ou <code className="font-mono">@Controller</code> e anotações <code className="font-mono">@GetMapping</code>, <code className="font-mono">@PostMapping</code> etc.</>
            )}
          </div>
          {activeLlmProvider?.enabled && scan.kind === 'project' && <CodeDocsSkillsHint projectPath={projectPath} reason="no-endpoints" />}
        </>
      )}

      {scan && scan.docs.length > 0 && (
        <div className="flex-1 min-h-[480px] flex flex-col @3xl:flex-row gap-4">
          <section aria-label={scan.kind === 'folder' ? 'Documentos encontrados' : 'Endpoints encontrados'} className="@3xl:w-[300px] @5xl:w-[380px] shrink-0 min-h-0 max-h-[360px] @3xl:max-h-none flex flex-col gap-2">
            <div className="text-2xs text-muted-foreground">
              {scan.kind === 'folder' ? `${scan.docs.length} documento(s) ${scan.source === 'openwiki' ? 'do OpenWiki' : 'na pasta'}` : `${scan.docs.length} endpoint(s) em ${scan.controllers} controller(s)`} · módulo <span className="font-mono text-foreground">{scan.module}</span>
              {` · ${describeStatusCounts(counts)}`}
              {scan.truncated && ' · varredura cortada no limite de arquivos'}
            </div>
            <div className="flex items-center gap-3 text-2xs">
              <button type="button" onClick={() => codeDocs.changeSelection(scan.docs.map((d) => d.id))} className="font-semibold text-primary hover:underline cursor-pointer">Marcar todos</button>
              <button type="button" onClick={() => codeDocs.changeSelection([])} className="font-semibold text-primary hover:underline cursor-pointer">Desmarcar</button>
            </div>
            <div className="flex-1 min-h-0 overflow-y-auto space-y-1.5 pr-1">
              {scan.docs.map((d) => (
                <div key={d.id} className={`flex items-center gap-2.5 rounded-xl border px-3 py-2 ${previewId === d.id ? 'border-primary/60 bg-muted/40' : 'border-border bg-card'}`}>
                  <input type="checkbox" aria-label={`Publicar ${d.title}`} checked={selected.includes(d.id)} onChange={() => codeDocs.toggle(d.id)} />
                  <button type="button" onClick={() => setPreviewId(d.id)} className="min-w-0 flex-1 text-left cursor-pointer" aria-current={previewId === d.id ? 'true' : undefined}>
                    {d.url ? (
                      <>
                        <div className="text-xs font-mono font-semibold text-foreground truncate"><span className="text-primary">{d.method}</span> {d.url}</div>
                        <div className="text-2xs text-muted-foreground truncate">{d.controller}</div>
                      </>
                    ) : (
                      <>
                        <div className="text-xs font-semibold text-foreground truncate">{d.title}</div>
                        <div className="text-2xs text-muted-foreground truncate font-mono">{d.sourceFile}</div>
                      </>
                    )}
                  </button>
                  <span className={`text-2xs font-semibold px-2 py-0.5 rounded-md shrink-0 ${STATUS_TONE[d.status]}`}>{d.status === 'unknown' ? '—' : DOC_STATUS_LABEL[d.status]}</span>
                </div>
              ))}
            </div>
          </section>

          <DocsReviewPane
            scan={scan}
            preview={preview}
            edited={edited}
            onEdit={codeDocs.edit}
            onRestore={codeDocs.restore}
            editing={editing}
            onToggleEditing={codeDocs.toggleEditing}
            selectedCount={selected.length}
            published={published}
            imported={imported}
            busy={busy}
            onPublish={() => void publish()}
            onImportNow={() => void importNow()}
            onGoLinks={() => onGo('links')}
          />
        </div>
      )}
    </div>
  );
};
