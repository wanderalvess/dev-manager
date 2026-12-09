import React, { useEffect, useMemo, useState } from 'react';
import { AlertTriangle, CheckCircle2, FolderOpen, Loader2, Play, Upload } from 'lucide-react';
import type { GitProjectInfo, LlmProviderConfig } from '../../../../shared/types';
import type { KbCodeScan, KbGeneratedDoc, KbPublishCodeResult } from '../../../../shared/knowledgeBaseTypes';
import { MarkdownBlocks } from '../markdown/MarkdownBlocks';
import { parseMarkdownBlocks } from '../../utils/markdownReaderParser';
import { countByDocStatus, defaultSelection, DOC_STATUS_LABEL, stripFrontmatter } from '../../utils/codeDocsView';
import { buildSkillPrompt, CODE_DOCS_SKILLS, SKILLS_NEXT_STEP } from '../../utils/codeDocsSkills';
import { friendlyKbError } from '../../utils/knowledgeBaseView';
import type { DocsSection } from './DocsSidebar';

const errorText = (e: unknown): string => friendlyKbError(e instanceof Error ? e.message : String(e));
const OTHER = '__other__';

const STEPS = ['Escolher projeto', 'Mapear', 'Revisar', 'Publicar'];

const STATUS_TONE: Record<KbGeneratedDoc['status'], string> = {
  new: 'bg-success/10 text-success',
  changed: 'bg-warning/10 text-warning',
  same: 'bg-muted text-muted-foreground',
  unknown: 'bg-muted text-muted-foreground'
};

/** Gerar do código: mapeia os controllers Spring de um projeto e gera um rascunho de documento por endpoint para revisar e publicar. */
interface DocsGeneratePanelProps {
  onGo: (section: DocsSection) => void;
  onNavigateToSettings?: () => void;
  /** Provedor de IA ativo do Hub; sem ele, o painel sugere as skills do Claude para gerar a documentação. */
  activeLlmProvider?: LlmProviderConfig;
}

/** Sugestão das skills que geram a documentação do código fora do Hub (sem IA conectada, ou quando o mapeamento achou nada). */
const SkillsHint: React.FC<{ projectPath: string; reason: 'no-ai' | 'no-endpoints'; onNavigateToSettings?: () => void }> = ({ projectPath, reason, onNavigateToSettings }) => {
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const copy = (id: string, text: string) => {
    void navigator.clipboard.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
  };
  return (
    <aside aria-label="Skills para gerar a documentação do código" className="shrink-0 rounded-xl border border-primary/30 bg-primary/5 px-4 py-3 space-y-2.5">
      <div className="text-xs text-foreground">
        {reason === 'no-ai' ? (
          <>
            <strong>Nenhuma IA conectada.</strong> O mapeamento abaixo funciona sem IA, mas para uma documentação mais completa (fluxo de negócio, regras nos serviços e tabelas) peça ao Claude com uma destas skills:
          </>
        ) : (
          <>
            <strong>Nenhum endpoint Spring encontrado.</strong> Se o projeto usa outra tecnologia ou outro estilo, uma destas skills do Claude gera a documentação:
          </>
        )}
      </div>
      <div className="grid gap-2 md:grid-cols-2">
        {CODE_DOCS_SKILLS.map((skill) => {
          const prompt = buildSkillPrompt(skill, projectPath);
          return (
            <div key={skill.id} className="rounded-lg border border-border bg-card px-3 py-2.5 space-y-1.5">
              <div className="text-xs font-bold text-foreground">{skill.title} · <span className="font-mono text-primary">{skill.id}</span></div>
              <div className="text-2xs text-muted-foreground">{skill.covers}</div>
              <div className="rounded-md bg-muted/50 px-2 py-1.5 text-2xs font-mono text-foreground break-words">{prompt}</div>
              <button type="button" onClick={() => copy(skill.id, prompt)} className="text-2xs font-semibold text-primary hover:underline cursor-pointer">
                {copiedId === skill.id ? 'Copiado!' : 'Copiar pedido'}
              </button>
            </div>
          );
        })}
      </div>
      <p className="text-2xs text-muted-foreground">
        {SKILLS_NEXT_STEP}
        {reason === 'no-ai' && onNavigateToSettings && (
          <>
            {' '}Ou conecte um provedor em{' '}
            <button type="button" onClick={onNavigateToSettings} className="font-semibold text-primary hover:underline cursor-pointer">Configurações → IA &amp; LLM</button>.
          </>
        )}
      </p>
    </aside>
  );
};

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
  const [copied, setCopied] = useState<number | null>(null);
  const [edited, setEdited] = useState<Record<string, string>>({});
  const [editing, setEditing] = useState(false);

  useEffect(() => {
    window.electronAPI.listProjects?.().then(setProjects).catch(() => setProjects([]));
  }, []);

  const projectPath = choice === OTHER ? customPath : choice;
  const preview = scan?.docs.find((d) => d.id === previewId) ?? null;
  const shownContent = preview ? (edited[preview.id] ?? preview.content) : '';
  const blocks = useMemo(() => parseMarkdownBlocks(stripFrontmatter(shownContent)), [shownContent]);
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
    if (!dir) return;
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
    <div className="flex-1 min-h-0 flex flex-col gap-3">
      <div className="shrink-0">
        <h1 className="text-lg leading-tight font-bold tracking-tight text-foreground">Gerar do código</h1>
        <p className="text-xs text-muted-foreground">
          Mapeia os controllers Spring de um projeto Java e gera um documento por endpoint, ou importa uma pasta de Markdown pronto (ex.: saída das skills). Nada é publicado sem você revisar e aprovar.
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
          <button type="button" onClick={() => void pickFolder()} className="h-9 inline-flex items-center gap-1.5 rounded-lg border border-border px-3 text-xs font-semibold text-foreground cursor-pointer">
            <FolderOpen className="w-3.5 h-3.5" /> {customPath ? customPath : 'Escolher pasta'}
          </button>
        )}
        <label className="flex flex-col gap-1 text-2xs text-muted-foreground">
          Módulo (opcional)
          <input aria-label="Módulo" value={module} onChange={(e) => setModule(e.target.value)} placeholder="nome da pasta do projeto" className={`${field} w-56`} />
        </label>
        <button type="button" onClick={() => void runScan()} disabled={!projectPath || busy !== null} className="h-9 inline-flex items-center gap-1.5 rounded-lg bg-primary text-primary-foreground px-4 text-xs font-semibold disabled:opacity-50 cursor-pointer">
          {busy === 'scan' ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Play className="w-3.5 h-3.5" />} Mapear projeto
        </button>
        <button type="button" onClick={() => void runImportFolder()} disabled={busy !== null} title="Importa Markdown já pronto, como a saída das skills map-java-project e map-delphi-project" className="h-9 inline-flex items-center gap-1.5 rounded-lg border border-border px-4 text-xs font-semibold text-foreground disabled:opacity-50 cursor-pointer">
          {busy === 'folder' ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <FolderOpen className="w-3.5 h-3.5" />} Importar pasta de documentos…
        </button>
      </div>

      {!activeLlmProvider?.enabled && <SkillsHint projectPath={projectPath} reason="no-ai" onNavigateToSettings={onNavigateToSettings} />}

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
          {activeLlmProvider?.enabled && scan.kind === 'project' && <SkillsHint projectPath={projectPath} reason="no-endpoints" />}
        </>
      )}

      {scan && scan.docs.length > 0 && (
        <div className="flex-1 min-h-0 flex flex-col lg:flex-row gap-4">
          <section aria-label={scan.kind === 'folder' ? 'Documentos encontrados' : 'Endpoints encontrados'} className="lg:w-[420px] shrink-0 min-h-0 flex flex-col gap-2">
            <div className="text-2xs text-muted-foreground">
              {scan.kind === 'folder' ? `${scan.docs.length} documento(s) na pasta` : `${scan.docs.length} endpoint(s) em ${scan.controllers} controller(s)`} · módulo <span className="font-mono text-foreground">{scan.module}</span>
              {` · ${counts.new} novo(s), ${counts.changed} alteram, ${counts.same} iguais`}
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

          <article aria-label="Revisão" className="flex-1 min-w-0 min-h-0 flex flex-col rounded-[14px] border border-border bg-card">
            {preview && (
              <>
                <header className="px-4 py-3 border-b border-border shrink-0">
                  {preview.url ? (
                    <>
                      <div className="text-sm font-bold font-mono text-foreground">{preview.method} {preview.url}</div>
                      <div className="text-2xs text-muted-foreground">{preview.controller} · {preview.sourceFile}</div>
                    </>
                  ) : (
                    <>
                      <div className="text-sm font-bold text-foreground">{preview.title}</div>
                      <div className="text-2xs text-muted-foreground font-mono">{preview.sourceFile}</div>
                    </>
                  )}
                  <div className="mt-2 flex items-center gap-3 text-2xs">
                    <button type="button" onClick={() => setEditing((v) => !v)} className="font-semibold text-primary hover:underline cursor-pointer">
                      {editing ? 'Ver formatado' : 'Editar texto'}
                    </button>
                    {preview.id in edited && (
                      <>
                        <span className="font-semibold text-warning">editado</span>
                        <button
                          type="button"
                          onClick={() => setEdited(({ [preview.id]: _drop, ...rest }) => rest)}
                          className="font-semibold text-muted-foreground hover:text-foreground cursor-pointer"
                        >
                          Restaurar rascunho
                        </button>
                      </>
                    )}
                  </div>
                </header>
                <div className="flex-1 min-h-0 overflow-y-auto px-5 py-4 text-[13px]">
                  {editing ? (
                    <textarea
                      aria-label="Texto do documento"
                      value={shownContent}
                      onChange={(e) => setEdited((cur) => ({ ...cur, [preview.id]: e.target.value }))}
                      className="w-full h-full min-h-[320px] resize-none rounded-lg border border-border bg-background p-3 font-mono text-xs text-foreground outline-none focus:border-primary"
                    />
                  ) : (
                  <MarkdownBlocks
                    blocks={blocks}
                    searchTerm=""
                    copiedCodeIndex={copied}
                    onCopyCode={(code, i) => {
                      void navigator.clipboard.writeText(code);
                      setCopied(i);
                      setTimeout(() => setCopied(null), 2000);
                    }}
                  />
                  )}
                </div>
              </>
            )}
            <footer className="shrink-0 border-t border-border px-4 py-3 flex flex-wrap items-center gap-3">
              {!published ? (
                <>
                  <span className="text-xs text-muted-foreground flex-1 min-w-[200px]">{selected.length} de {scan.docs.length} selecionado(s). Vai para <code className="font-mono">docs/Documentação do Código/{scan.module}/</code> na pasta do prompt-hub.</span>
                  <button type="button" onClick={() => void publish()} disabled={selected.length === 0 || busy !== null} className="inline-flex items-center gap-1.5 rounded-lg bg-primary text-primary-foreground px-4 py-2 text-xs font-semibold disabled:opacity-50 cursor-pointer">
                    {busy === 'publish' ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Upload className="w-3.5 h-3.5" />} Publicar {selected.length} na pasta
                  </button>
                </>
              ) : (
                <>
                  <span className="text-xs text-foreground flex-1 min-w-[220px] flex items-center gap-1.5">
                    <CheckCircle2 className="w-4 h-4 text-success shrink-0" />
                    {published.written} arquivo(s) gravado(s) em <code className="font-mono">{published.root}</code>. {imported ?? 'Importe para o servidor receber os documentos.'}
                  </span>
                  {!imported && (
                    <button type="button" onClick={() => void importNow()} disabled={busy !== null} className="inline-flex items-center gap-1.5 rounded-lg bg-primary text-primary-foreground px-4 py-2 text-xs font-semibold disabled:opacity-50 cursor-pointer">
                      {busy === 'import' ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Upload className="w-3.5 h-3.5" />} Importar agora
                    </button>
                  )}
                  {imported && (
                    <button type="button" onClick={() => onGo('links')} className="text-xs font-semibold text-primary hover:underline cursor-pointer">Ligar ao TDN em Vínculos →</button>
                  )}
                </>
              )}
            </footer>
          </article>
        </div>
      )}
    </div>
  );
};
