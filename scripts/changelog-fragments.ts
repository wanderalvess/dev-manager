/** Leitura, validação e junção das novidades escritas em `changelog/*.md`. Só funções puras: o disco fica em changelog.ts. */

export const SECTION_ORDER = ['Adicionado', 'Alterado', 'Corrigido', 'Segurança', 'Removido'] as const;
export type SectionName = (typeof SECTION_ORDER)[number];
export type Sections = Partial<Record<SectionName, string[]>>;

export interface ChangelogSource {
  name: string;
  content: string;
}

export interface ParsedSource {
  sections: Sections;
  errors: string[];
}

const VERSION_HEADER = /^## \[([^\]]+)\]/;
const UNRELEASED = 'Não lançado';

const isSectionName = (value: string): value is SectionName => (SECTION_ORDER as readonly string[]).includes(value);

function toLines(content: string): string[] {
  return content.replace(/^\uFEFF/, '').split(/\r\n|\n|\r/);
}

function trimBlankLines(lines: string[]): string[] {
  let start = 0;
  let end = lines.length;
  while (start < end && !lines[start].trim()) start++;
  while (end > start && !lines[end - 1].trim()) end--;
  return lines.slice(start, end);
}

export function parseSections({ name, content }: ChangelogSource): ParsedSource {
  const errors: string[] = [];
  const blocks: { title: SectionName | null; line: number; body: string[] }[] = [];
  let fence: string | null = null;

  toLines(content).forEach((line, index) => {
    const at = `${name}:${index + 1}`;
    const marker = line.match(/^\s*(`{3,}|~{3,})/)?.[1];
    const insideFence = fence !== null;
    if (marker && fence === null) fence = marker;
    else if (marker && fence && marker.startsWith(fence) && line.trim() === marker) fence = null;

    const heading = insideFence || marker ? null : line.match(/^(#{1,6})\s+(.*?)\s*$/);
    if (heading) {
      const title = heading[1] === '###' && isSectionName(heading[2]) ? heading[2] : null;
      if (!title) errors.push(`${at}: título "${line.trim()}" não é aceito. Use ### com ${SECTION_ORDER.join(', ')}.`);
      blocks.push({ title, line: index + 1, body: [] });
    } else if (blocks.length > 0) {
      blocks[blocks.length - 1].body.push(line);
    } else if (line.trim()) {
      errors.push(`${at}: texto fora de subseção. Comece com um título como "### Corrigido".`);
    }
  });

  const sections: Sections = {};
  for (const block of blocks) {
    if (!block.title) continue;
    const body = trimBlankLines(block.body);
    if (!body[0]?.startsWith('- ')) {
      errors.push(`${name}:${block.line}: "### ${block.title}" precisa começar com um item iniciado por "- ".`);
      continue;
    }
    sections[block.title] = [...(sections[block.title] ?? []), ...body];
  }
  if (blocks.length === 0 && errors.length === 0) errors.push(`${name}: arquivo vazio.`);
  return { sections, errors };
}

/** Junta na ordem recebida, sem alterar o texto dos itens. */
export function mergeSections(parts: Sections[]): Sections {
  const merged: Sections = {};
  for (const title of SECTION_ORDER) {
    const lines = parts.flatMap((part) => part[title] ?? []);
    if (lines.length > 0) merged[title] = lines;
  }
  return merged;
}

export function countItems(sections: Sections): number {
  return SECTION_ORDER.reduce((total, title) => total + (sections[title] ?? []).filter((line) => line.startsWith('- ')).length, 0);
}

export function renderVersion(version: string, date: string, sections: Sections): string {
  const blocks = SECTION_ORDER.filter((title) => sections[title]).map((title) => [`### ${title}`, ...sections[title]!].join('\n'));
  return `## [${version}] - ${date}\n${blocks.join('\n\n')}\n`;
}

function findVersionHeaders(changelog: string): { version: string; start: number }[] {
  return [...changelog.matchAll(new RegExp(VERSION_HEADER.source, 'gm'))].map((match) => ({ version: match[1].trim(), start: match.index }));
}

export interface ReleaseInput {
  changelog: string;
  fragments: ChangelogSource[];
  version: string;
  date: string;
}

export type ReleaseResult =
  | { ok: true; changelog: string; items: number; section: string }
  | { ok: false; errors: string[] };

export function buildRelease({ changelog, fragments, version, date }: ReleaseInput): ReleaseResult {
  if (!/^\d+\.\d+\.\d+$/.test(version)) return { ok: false, errors: [`Versão inválida no package.json: "${version}".`] };
  const headers = findVersionHeaders(changelog);
  if (headers.length === 0) return { ok: false, errors: ['CHANGELOG.md não tem nenhuma seção de versão.'] };
  if (headers.some((header) => header.version === version)) {
    return { ok: false, errors: [`CHANGELOG.md já tem a versão ${version}. Suba a versão no package.json antes.`] };
  }

  const pending = headers.findIndex((header) => header.version === UNRELEASED);
  if (pending > 0) return { ok: false, errors: [`"[${UNRELEASED}]" precisa ser a primeira seção do CHANGELOG.md.`] };
  const start = headers[0].start;
  const end = pending === 0 ? (headers[1]?.start ?? changelog.length) : start;
  // Sem a linha do título, que é a primeira; o que sobra tem o mesmo formato de um arquivo de changelog/
  const unreleased = toLines(changelog.slice(start, end)).slice(1).join('\n');

  const sources = [...fragments].sort((a, b) => (a.name < b.name ? -1 : 1));
  const parsed = sources.map(parseSections);
  if (unreleased.trim()) parsed.unshift(parseSections({ name: `CHANGELOG.md [${UNRELEASED}]`, content: unreleased }));

  const errors = parsed.flatMap((part) => part.errors);
  if (errors.length > 0) return { ok: false, errors };
  const sections = mergeSections(parsed.map((part) => part.sections));
  const items = countItems(sections);
  if (items === 0) return { ok: false, errors: ['Não há nenhuma novidade para lançar.'] };

  const section = renderVersion(version, date, sections);
  const eol = changelog.includes('\r\n') ? '\r\n' : '\n';
  const inserted = `${section}\n`.replace(/\n/g, eol);
  return { ok: true, changelog: changelog.slice(0, start) + inserted + changelog.slice(end), items, section };
}
