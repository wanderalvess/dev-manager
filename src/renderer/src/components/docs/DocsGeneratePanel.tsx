import React, { useEffect, useMemo, useState } from 'react';
import { AlertTriangle, FolderOpen, Loader2, Play } from 'lucide-react';
import type { GitProjectInfo, LlmProviderConfig } from '../../../../shared/types';
import type { KbCodeScan, KbGeneratedDoc, KbOpenWikiInfo, KbPublishCodeResult } from '../../../../shared/knowledgeBaseTypes';
import { countByDocStatus, defaultSelection, describeStatusCounts, DOC_STATUS_LABEL, folderName } from '../../utils/codeDocsView';
import { friendlyKbError } from '../../utils/knowledgeBaseView';
import { CodeDocsSkillsHint } from './CodeDocsSkillsHint';
import { DocsReviewPane } from './DocsReviewPane';
import { OpenWikiBanner } from './OpenWikiBanner';
import type { DocsSection } from './DocsSidebar';

const errorText = (e: unknown): string => friendlyKbError(e instanceof Error ? e.message : String(e));
const OTHER = '__other__';

const STEPS = ['Escolher projeto', 'Ler ou mapear', 'Revisar', 'Publicar'];

const STATUS_TONE: Record<KbGeneratedDoc['status'], string> = {
  new: 'bg-success/10 text-success',
  changed: 'bg-warning/10 text-warning',
  same: 'bg-muted text-muted-foreground',
  unknown: 'bg-muted text-muted-foreground'
};

/**
 * Gerar do código: usa a pasta `openwiki/` que a esteira de CI gera no repositório; sem ela, mapeia os controllers Spring
 * (um rascunho por endpoint) ou importa uma pasta de Markdown pronto. Tudo passa pela revisão antes de publicar.
 */
interface DocsGeneratePanelProps {
  onGo: (section: DocsSection) => void;
  onNavigateToSettings?: () => void;
  /** Provedor de IA ativo do Hub; sem ele, o painel sugere as skills do Claude para gerar a documentação. */
  activeLlmProvider?: LlmProviderConfig;
}

export const DocsGeneratePanel: React.FC<DocsGeneratePanelProps> = ({ onGo, onNavigateToSettings, activeLlmProvider }) => {
  const [projects, setProjects] = useState<GitProjectInfo[]>([]);
  const [choice, setChoice] = useState<string>('');
  const [customPath, setCustomPath] = useState('');
  const [module, setModule] = useState('');
  const [scan, setScan] = useState<KbCodeScan | null>(null);
  const [selected, setSelected] = useState<string[]>([]);
  const [previewId, setPreviewId] = useState<string | null>(null);
  const [busy, setBusy] = useState<'scan' | 'folder' | 'publish' | 'import' | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [published, setPublished] = useState<KbPublishCodeResult | null>(null);
  const [imported, setImported] = useState<string | null>(null);
  const [edited, setEdited] = useState<Record<string, string>>({});
  const [editing, setEditing] = useState(false);
  const [openWiki, setOpenWiki] = useState<KbOpenWikiInfo | null>(null);

  useEffect(() => {
    window.electronAPI.listProjects?.().then(setProjects).catch(() => setProjects([]));
  }, []);

  const projectPath = choice === OTHER ? customPath : choice;

  // A esteira de CI gera a pasta openwiki/ na raiz do repositório; quando ela existe, é a fonte da documentação.
  useEffect(() => {
    setOpenWiki(null);
    if (!projectPath) return;
    let alive = true;
    window.electronAPI.kbDetectOpenWiki?.(projectPath)
      .then((info) => { if (alive) setOpenWiki(info); })
      .catch(() => { if (alive) setOpenWiki(null); });
    return () => { alive = false; };
  }, [projectPath]);

  const preview = scan?.docs.find((d) => d.id === previewId) ?? null;
  const counts = useMemo(() => countByDocStatus(scan?.docs ?? []), [scan]);
  const step = published ? 4 : scan ? 3 : (busy === 'scan' || busy === 'folder') ? 2 : projectPath ? 1 : 0;

  const pickFolder = async () => {
    const dir = await window.electronAPI.selectDirectory();
    if (dir) {
      setCustomPath(dir);
      setChoice(OTHER);
    }
  };

  const runScan = async () => {
    setBusy('scan');
    setError(null);
    setPublished(null);
    setImported(null);
    setEdited({});
    setEditing(false);
    try {
      const res = await window.electronAPI.kbScanCode(projectPath, module.trim() || undefined);
      setScan(res);
      setSelected(defaultSelection(res.docs));
      setPreviewId(res.docs[0]?.id ?? null);
    } catch (err) {
      setScan(null);
      setError(errorText(err));
    } finally {
      setBusy(null);
    }
  };

  const runImportFolder = async () => {
    const dir = await window.electronAPI.selectDirectory();
    if (dir) await runFolder(dir);
  };

  const runFolder = async (dir: string) => {
    setBusy('folder');
    setError(null);
    setPublished(null);
    setImported(null);
    setEdited({});
    setEditing(false);
    try {
      const res = await window.electronAPI.kbScanCodeFolder(dir, module.trim() || undefined);
      setScan(res);
      setSelected(defaultSelection(res.docs));
      setPreviewId(res.docs[0]?.id ?? null);
    } catch (err) {
      setScan(null);
      setError(errorText(err));
    } finally {
      setBusy(null);
    }
  };

  const publish = async () => {
    if (!scan) return;
    setBusy('publish');
    setError(null);
    try {
      const overrides = Object.fromEntries(selected.filter((id) => id in edited).map((id) => [id, edited[id]]));
      setPublished(await window.electronAPI.kbPublishCode(scan.scanId, selected, overrides));
    } catch (err) {
      setError(errorText(err));
    } finally {
      setBusy(null);
    }
  };

  const importNow = async () => {
    setBusy('import');
    setError(null);
    try {
      const s = await window.electronAPI.kbImport();
      setImported(`Importado: ${s.created} novo(s), ${s.updated} atualizado(s), ${s.unchanged} sem mudança${s.errors ? `, ${s.errors} com erro` : ''}.`);
    } catch (err) {
      setError(errorText(err));
    } finally {
      setBusy(null);
    }
  };

  const toggle = (id: string) => setSelected((cur) => (cur.includes(id) ? cur.filter((x) => x !== id) : [...cur, id]));
  const field = 'h-9 rounded-lg border border-border bg-card px-3 text-xs text-foreground outline-none focus:border-primary';

  return (
    <div className="@container flex-1 min-h-0 flex flex-col gap-3 overflow-y-auto pr-1">
      <div className="shrink-0">
        <h1 className="text-lg leading-tight font-bold tracking-tight text-foreground">Gerar do código</h1>
        <p className="text-xs text-muted-foreground">
          Usa a documentação que a esteira de CI gera na pasta <code className="font-mono">openwiki/</code> do repositório. Sem ela, mapeia os controllers Spring de um projeto Java ou importa uma pasta de Markdown pronto (ex.: saída das skills). Nada é publicado sem você revisar e aprovar.
        </p>
      </div>

      <ol className="shrink-0 flex flex-wrap items-center gap-x-5 gap-y-1 rounded-xl border border-border bg-card px-4 py-2.5 text-xs" aria-label="Etapas">
        {STEPS.map((label, i) => {
          const state = i < step ? 'done' : i === step ? 'now' : 'next';
          return (
            <li key={label} className={`flex items-center gap-2 font-semibold ${state === 'next' ? 'text-muted-foreground' : 'text-foreground'}`}>
              <span className={`w-5 h-5 rounded-full border text-[11px] flex items-center justify-center ${state === 'done' ? 'border-success text-success' : state === 'now' ? 'border-primary text-primary' : 'border-border'}`}>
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
            <option value={OTHER}>Outra pasta…</option>
          </select>
        </label>
        {choice === OTHER && (
          <button type="button" onClick={() => void pickFolder()} title={customPath || undefined} aria-label={customPath ? `Pasta do projeto: ${customPath}` : 'Escolher pasta'} className="h-9 max-w-[360px] inline-flex items-center gap-1.5 rounded-lg border border-border px-3 text-xs font-semibold text-foreground cursor-pointer">
            <FolderOpen className="w-3.5 h-3.5 shrink-0" /> <span className="truncate">{customPath ? folderName(customPath) : 'Escolher pasta'}</span>
          </button>
        )}
      </div>

      {openWiki && scan?.source !== 'openwiki' && (
        <OpenWikiBanner info={openWiki} busy={busy === 'folder'} disabled={busy !== null} onUse={() => void runFolder(openWiki.path)} />
      )}

      <div className="shrink-0 flex flex-wrap items-end gap-3">
        <label className="flex flex-col gap-1 text-2xs text-muted-foreground">
          Módulo (opcional)
          <input aria-label="Módulo" value={module} onChange={(e) => setModule(e.target.value)} placeholder="nome da pasta do projeto" className={`${field} w-56`} />
        </label>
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
              <button type="button" onClick={onNavigateToSettings} className="font-semibold underline cursor-pointer">Abrir Configurações → IA &amp; LLM</button>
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
              <button type="button" onClick={() => setSelected(scan.docs.map((d) => d.id))} className="font-semibold text-primary hover:underline cursor-pointer">Marcar todos</button>
              <button type="button" onClick={() => setSelected([])} className="font-semibold text-primary hover:underline cursor-pointer">Desmarcar</button>
            </div>
            <div className="flex-1 min-h-0 overflow-y-auto space-y-1.5 pr-1">
              {scan.docs.map((d) => (
                <div key={d.id} className={`flex items-center gap-2.5 rounded-xl border px-3 py-2 ${previewId === d.id ? 'border-primary/60 bg-muted/40' : 'border-border bg-card'}`}>
                  <input type="checkbox" aria-label={`Publicar ${d.title}`} checked={selected.includes(d.id)} onChange={() => toggle(d.id)} />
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
                  <span className={`text-[11px] font-semibold px-2 py-0.5 rounded-md shrink-0 ${STATUS_TONE[d.status]}`}>{d.status === 'unknown' ? '—' : DOC_STATUS_LABEL[d.status]}</span>
                </div>
              ))}
            </div>
          </section>

          <DocsReviewPane
            scan={scan}
            preview={preview}
            edited={edited}
            onEdit={(id, text) => setEdited((cur) => ({ ...cur, [id]: text }))}
            onRestore={(id) => setEdited(({ [id]: _drop, ...rest }) => rest)}
            editing={editing}
            onToggleEditing={() => setEditing((v) => !v)}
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
