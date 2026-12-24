import { useEffect, useRef, useState } from 'react';
import type { GitProjectInfo } from '../../../../shared/types';
import type { KbCodeScan, KbOpenWikiInfo, KbPublishCodeResult } from '../../../../shared/knowledgeBaseTypes';
import { requestConfirm } from '../../components/ui/confirmService';
import { defaultSelection } from '../../utils/codeDocsView';
import { friendlyKbError } from '../../utils/knowledgeBaseView';

const errorText = (e: unknown): string => friendlyKbError(e instanceof Error ? e.message : String(e));

/** Opção "Outra pasta…" da lista de projetos. */
export const OTHER_PROJECT = '__other__';

export type CodeDocsBusy = 'scan' | 'folder' | 'publish' | 'import' | null;

/**
 * Documentar a partir do código: projeto escolhido, rascunhos, o que a pessoa editou e o que já foi publicado.
 * Fica na página da Documentação para o trabalho não se perder ao trocar de área.
 */
export function useCodeDocs() {
  const [projects, setProjects] = useState<GitProjectInfo[]>([]);
  const [choice, setChoice] = useState<string>('');
  const [customPath, setCustomPath] = useState('');
  const [module, setModule] = useState('');
  const [scan, setScan] = useState<KbCodeScan | null>(null);
  const [selected, setSelected] = useState<string[]>([]);
  const [previewId, setPreviewId] = useState<string | null>(null);
  const [busy, setBusy] = useState<CodeDocsBusy>(null);
  const [error, setError] = useState<string | null>(null);
  const [published, setPublished] = useState<KbPublishCodeResult | null>(null);
  const [imported, setImported] = useState<string | null>(null);
  const [edited, setEdited] = useState<Record<string, string>>({});
  const [editing, setEditing] = useState(false);
  const [openWiki, setOpenWiki] = useState<KbOpenWikiInfo | null>(null);

  useEffect(() => {
    window.electronAPI.listProjects?.().then(setProjects).catch(() => setProjects([]));
  }, []);

  const projectPath = choice === OTHER_PROJECT ? customPath : choice;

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

  /** O que foi publicado deixa de valer quando o texto ou a seleção muda: o rodapé volta a oferecer Publicar. */
  const revision = useRef(0);
  const resetPublication = () => {
    revision.current++;
    setPublished(null);
    setImported(null);
  };

  const pickFolder = async () => {
    const dir = await window.electronAPI.selectDirectory();
    if (dir) {
      setCustomPath(dir);
      setChoice(OTHER_PROJECT);
    }
  };

  const confirmDiscardEdits = async (): Promise<boolean> => {
    const count = Object.keys(edited).length;
    if (count === 0) return true;
    return requestConfirm({
      title: 'Descartar o que você editou?',
      message: `Os novos rascunhos substituem ${count === 1 ? 'o documento que você editou' : `os ${count} documentos que você editou`}.`,
      confirmLabel: 'Descartar e continuar',
      tone: 'warning'
    });
  };

  /** Troca os rascunhos pelos que `load` trouxer. Se falhar, os atuais e as edições continuam na tela. */
  const loadDrafts = async (kind: 'scan' | 'folder', load: () => Promise<KbCodeScan>) => {
    if (busy !== null || !(await confirmDiscardEdits())) return;
    setBusy(kind);
    setError(null);
    try {
      const res = await load();
      setScan(res);
      setSelected(defaultSelection(res.docs));
      setPreviewId(res.docs[0]?.id ?? null);
      setEdited({});
      setEditing(false);
      resetPublication();
    } catch (err) {
      setError(errorText(err));
    } finally {
      setBusy(null);
    }
  };

  const runScan = () => loadDrafts('scan', () => window.electronAPI.kbScanCode(projectPath, module.trim() || undefined));
  const runFolder = (dir: string) => loadDrafts('folder', () => window.electronAPI.kbScanCodeFolder(dir, module.trim() || undefined));
  const runImportFolder = async () => {
    const dir = await window.electronAPI.selectDirectory();
    if (dir) await runFolder(dir);
  };

  const publish = async () => {
    if (!scan) return;
    const publishedRevision = revision.current;
    setBusy('publish');
    setError(null);
    // A importação anterior não inclui o que está sendo gravado agora.
    setImported(null);
    try {
      const overrides = Object.fromEntries(selected.filter((id) => id in edited).map((id) => [id, edited[id]]));
      const result = await window.electronAPI.kbPublishCode(scan.scanId, selected, overrides);
      // Editou enquanto publicava: o que foi gravado já não é o que está na tela.
      if (revision.current === publishedRevision) setPublished(result);
    } catch (err) {
      setError(errorText(err));
    } finally {
      setBusy(null);
    }
  };

  const importNow = async () => {
    const importedRevision = revision.current;
    setBusy('import');
    setError(null);
    try {
      const s = await window.electronAPI.kbImport();
      // Editou enquanto importava: o resultado é de um texto que já não está na tela.
      if (revision.current !== importedRevision) return;
      setImported(`Importado: ${s.created} novo(s), ${s.updated} atualizado(s), ${s.unchanged} sem mudança${s.errors ? `, ${s.errors} com erro` : ''}.`);
    } catch (err) {
      setError(errorText(err));
    } finally {
      setBusy(null);
    }
  };

  const changeSelection = (ids: string[]) => {
    setSelected(ids);
    resetPublication();
  };
  const toggle = (id: string) => changeSelection(selected.includes(id) ? selected.filter((x) => x !== id) : [...selected, id]);

  const edit = (id: string, text: string) => {
    setEdited((cur) => ({ ...cur, [id]: text }));
    resetPublication();
  };
  const restore = (id: string) => {
    setEdited(({ [id]: _drop, ...rest }) => rest);
    resetPublication();
  };

  return {
    projects,
    choice,
    setChoice,
    customPath,
    projectPath,
    module,
    setModule,
    openWiki,
    scan,
    selected,
    changeSelection,
    toggle,
    previewId,
    setPreviewId,
    edited,
    edit,
    restore,
    editing,
    toggleEditing: () => setEditing((v) => !v),
    busy,
    error,
    published,
    imported,
    pickFolder,
    runScan,
    runFolder,
    runImportFolder,
    publish,
    importNow
  };
}
