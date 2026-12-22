/** Telas da Documentação. */
export type DocsSection = 'library' | 'ask' | 'links' | 'coverage' | 'generate' | 'tdn' | 'divergences' | 'sources';

/** Itens do menu: cada área reúne as telas de uma mesma tarefa. */
export type DocsArea = 'documents' | 'ask' | 'write' | 'compare' | 'settings';

export interface DocsAreaSpec {
  id: DocsArea;
  label: string;
  hint: string;
  tabs: Array<{ section: DocsSection; label: string }>;
}

export const DOCS_AREAS: DocsAreaSpec[] = [
  { id: 'documents', label: 'Documentos', hint: 'Ler e buscar os seus arquivos', tabs: [{ section: 'library', label: 'Documentos' }] },
  { id: 'ask', label: 'Perguntar', hint: 'A IA responde e cita a fonte', tabs: [{ section: 'ask', label: 'Perguntar' }] },
  {
    id: 'write',
    label: 'Escrever',
    hint: 'Documentar uma issue ou um código',
    tabs: [
      { section: 'tdn', label: 'A partir de uma issue' },
      { section: 'generate', label: 'A partir do código' }
    ]
  },
  {
    id: 'compare',
    label: 'Código × TDN',
    hint: 'O que falta ou está diferente no TDN',
    tabs: [
      { section: 'coverage', label: 'Resumo' },
      { section: 'links', label: 'Ligar páginas' },
      { section: 'divergences', label: 'Divergências' }
    ]
  },
  { id: 'settings', label: 'Configurar', hint: 'Pastas, Confluence, Jira e índice', tabs: [{ section: 'sources', label: 'Configurar' }] }
];

export function docsAreaOf(section: DocsSection): DocsAreaSpec {
  return DOCS_AREAS.find((area) => area.tabs.some((tab) => tab.section === section)) ?? DOCS_AREAS[0];
}

/** Tela a abrir ao clicar na área: a última usada nela, ou a primeira. */
export function sectionForArea(area: DocsAreaSpec, lastSections: Partial<Record<DocsArea, DocsSection>>): DocsSection {
  const last = lastSections[area.id];
  return last && area.tabs.some((tab) => tab.section === last) ? last : area.tabs[0].section;
}

/** Telas da área Código × TDN, que dividem os mesmos dados. */
export type CompareSection = Extract<DocsSection, 'coverage' | 'links' | 'divergences'>;

export function isCompareSection(section: DocsSection): section is CompareSection {
  return docsAreaOf(section).id === 'compare';
}
