import type { ConfluenceSourceConfig, DocFileInfo, DocFolderConfig, JiraSourceConfig } from '../../../shared/types';
import { deriveDocFolderLabel } from './docsFileMeta';

export type SourceKind = 'folder' | 'git' | 'confluence' | 'jira';

export interface SourceRow {
  id: string;
  kind: SourceKind;
  title: string;
  detail: string;
  enabled: boolean;
  /** Arquivos desta fonte no índice atual. */
  indexedFiles: number;
}

export const SOURCE_KIND_LABEL: Record<SourceKind, string> = {
  folder: 'Pasta local',
  git: 'Projetos Git',
  confluence: 'Confluence',
  jira: 'Jira'
};

interface SourceInputs {
  docFolders: DocFolderConfig[];
  indexProjectsDocs: boolean;
  confluenceSources: ConfluenceSourceConfig[];
  jiraSources: JiraSourceConfig[];
  files: DocFileInfo[];
}

function filesByLabel(files: DocFileInfo[]): Map<string, number> {
  const counts = new Map<string, number>();
  for (const f of files) counts.set(f.sourceLabel, (counts.get(f.sourceLabel) ?? 0) + 1);
  return counts;
}

/**
 * Lista as fontes configuradas com quantos arquivos cada uma tem no índice. O índice só guarda o rótulo da fonte,
 * então o que não casa com pasta, Confluence ou Jira configurados é tratado como projeto Git (se ligado).
 */
export function buildSourceRows({ docFolders, indexProjectsDocs, confluenceSources, jiraSources, files }: SourceInputs): SourceRow[] {
  const counts = filesByLabel(files);
  const used = new Set<string>();
  const take = (label: string): number => {
    used.add(label);
    return counts.get(label) ?? 0;
  };

  const rows: SourceRow[] = [];
  for (const f of docFolders) {
    const label = f.label || deriveDocFolderLabel(f.path);
    rows.push({ id: `folder:${f.path}`, kind: 'folder', title: label, detail: f.path, enabled: true, indexedFiles: take(label) });
  }
  for (const c of confluenceSources) {
    const label = c.name || c.spaceKey || 'Confluence';
    rows.push({ id: `confluence:${c.id}`, kind: 'confluence', title: c.name, detail: [c.baseUrl, c.spaceKey && `espaço ${c.spaceKey}`].filter(Boolean).join(' · '), enabled: c.enabled, indexedFiles: take(label) });
  }
  for (const j of jiraSources) {
    const label = j.name || j.projectKey || 'Jira';
    rows.push({ id: `jira:${j.id}`, kind: 'jira', title: j.name, detail: [j.baseUrl, j.projectKey && `projeto ${j.projectKey}`].filter(Boolean).join(' · '), enabled: j.enabled, indexedFiles: take(label) });
  }
  // Com Git desligado, o que sobra é de fonte já removida e some na próxima atualização: não é projeto Git.
  const leftover = indexProjectsDocs ? [...counts].filter(([label]) => !used.has(label)) : [];
  const gitFiles = leftover.reduce((n, [, c]) => n + c, 0);
  const gitProjects = leftover.length;
  rows.push({
    id: 'git',
    kind: 'git',
    title: 'Projetos Git',
    detail: indexProjectsDocs ? `docs e READMEs dos projetos cadastrados${gitProjects ? ` · ${gitProjects} projeto(s) no índice` : ''}` : 'ligue em Gerenciar fontes',
    enabled: indexProjectsDocs,
    indexedFiles: gitFiles
  });
  return rows;
}

/** "há 3 min", "há 2 h", "há 4 dias" a partir de uma data ISO; vazio se a data for inválida. */
export function formatAgo(iso: string | undefined, now: number = Date.now()): string {
  if (!iso) return '';
  const t = Date.parse(iso);
  if (Number.isNaN(t)) return '';
  const min = Math.max(0, Math.round((now - t) / 60_000));
  if (min < 1) return 'agora há pouco';
  if (min < 60) return `há ${min} min`;
  const h = Math.round(min / 60);
  if (h < 24) return `há ${h} h`;
  const d = Math.round(h / 24);
  return `há ${d} ${d === 1 ? 'dia' : 'dias'}`;
}
