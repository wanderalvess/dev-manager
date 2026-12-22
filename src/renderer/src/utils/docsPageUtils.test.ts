import { describe, expect, it } from 'vitest';
import {
  filterDocFiles,
  ALL_SOURCES_FILTER,
  describeDocContent,
  isLocalDoc,
  countFilesBySource,
  groupFilesByFolder,
  docFileFolder,
  ROOT_FOLDER_LABEL
} from './docsPageUtils';
import type { DocFileInfo } from '../../../shared/types';

function makeFile(overrides: Partial<DocFileInfo>): DocFileInfo {
  return { id: 'f1', title: 'Manual do Usuário', sourceLabel: 'Confluence', chunkCount: 3, ...overrides };
}

describe('filterDocFiles', () => {
  const files: DocFileInfo[] = [
    makeFile({ id: '1', title: 'Manual de Faturamento', sourceLabel: 'Confluence' }),
    makeFile({ id: '2', title: 'API de Pagamentos', sourceLabel: 'Jira' }),
    makeFile({ id: '3', title: 'README Backend', sourceLabel: 'Git' })
  ];

  it(`com sourceFilter "${ALL_SOURCES_FILTER}" e sem termo, devolve todos os arquivos`, () => {
    expect(filterDocFiles(files, ALL_SOURCES_FILTER, '')).toEqual(files);
  });

  it('filtra por fonte quando sourceFilter é diferente de TODOS', () => {
    const result = filterDocFiles(files, 'Jira', '');
    expect(result.map((f) => f.id)).toEqual(['2']);
  });

  it('filtra por título, case-insensitive', () => {
    const result = filterDocFiles(files, ALL_SOURCES_FILTER, 'faturamento');
    expect(result.map((f) => f.id)).toEqual(['1']);
  });

  it('combina fonte e título (E lógico)', () => {
    const result = filterDocFiles(files, 'Git', 'readme');
    expect(result.map((f) => f.id)).toEqual(['3']);
    expect(filterDocFiles(files, 'Confluence', 'readme')).toEqual([]);
  });

  it('termo com espaços em branco não filtra nada', () => {
    expect(filterDocFiles(files, ALL_SOURCES_FILTER, '   ')).toEqual(files);
  });
});

describe('organização de Documentos', () => {
  const files: DocFileInfo[] = [
    makeFile({ id: '1', title: 'C:\\docs\\pcpreco\\preco-fixo.md', sourceLabel: 'Pastas' }),
    makeFile({ id: '2', title: 'C:/docs/pcpreco/regiao.md', sourceLabel: 'Pastas' }),
    makeFile({ id: '3', title: 'api-preco/README.md', sourceLabel: 'Git' }),
    makeFile({ id: '4', title: 'Manual', sourceLabel: 'Confluence' })
  ];

  it('docFileFolder usa o diretório pai imediato, com separador \\ ou /', () => {
    expect(docFileFolder(files[0])).toBe('pcpreco');
    expect(docFileFolder(files[2])).toBe('api-preco');
    expect(docFileFolder(files[3])).toBe(ROOT_FOLDER_LABEL);
  });

  it('countFilesBySource conta por fonte e ordena por nome', () => {
    expect(countFilesBySource(files)).toEqual([
      { label: 'Confluence', count: 1 },
      { label: 'Git', count: 1 },
      { label: 'Pastas', count: 2 }
    ]);
  });

  it('groupFilesByFolder agrupa por pasta e deixa (raiz) por último', () => {
    expect(groupFilesByFolder(files)).toEqual([
      { folder: 'api-preco', count: 1 },
      { folder: 'pcpreco', count: 2 },
      { folder: ROOT_FOLDER_LABEL, count: 1 }
    ]);
  });
});

describe('describeDocContent', () => {
  it('não chama de vazio o que não conseguiu ler', () => {
    expect(describeDocContent(null)).toContain('Não foi possível ler');
    expect(describeDocContent('')).toBe('(Arquivo vazio)');
    expect(describeDocContent('# Guia')).toBe('# Guia');
  });
});

describe('isLocalDoc', () => {
  it('separa arquivo de página e issue', () => {
    expect(isLocalDoc('C:\\docs\\a.md')).toBe(true);
    expect(isLocalDoc('/home/dev/a.md')).toBe(true);
    expect(isLocalDoc('123456')).toBe(false);
    expect(isLocalDoc('DEV-10')).toBe(false);
  });
});
