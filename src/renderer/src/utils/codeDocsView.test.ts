import { describe, expect, it } from 'vitest';
import type { KbGeneratedDoc } from '../../../shared/knowledgeBaseTypes';
import { countByDocStatus, defaultSelection, describeStatusCounts, folderName, stripFrontmatter } from './codeDocsView';

const doc = (id: string, status: KbGeneratedDoc['status']): KbGeneratedDoc => ({
  id, relPath: id, title: id, method: 'GET', url: `/${id}`, controller: 'C.m', sourceFile: 'C.java', content: '', status
});

describe('codeDocsView', () => {
  const docs = [doc('a', 'new'), doc('b', 'same'), doc('c', 'changed'), doc('d', 'unknown')];

  it('pré-seleciona tudo menos o que já está igual', () => {
    expect(defaultSelection(docs)).toEqual(['a', 'c', 'd']);
  });

  it('conta por status', () => {
    expect(countByDocStatus(docs)).toEqual({ new: 1, changed: 1, same: 1, unknown: 1 });
  });

  it('tira o frontmatter só do começo', () => {
    expect(stripFrontmatter('---\ntitle: x\n---\n# 1. A\n---\nfim')).toBe('# 1. A\n---\nfim');
    expect(stripFrontmatter('# sem')).toBe('# sem');
  });
});

describe('describeStatusCounts', () => {
  it('sem pasta do prompt-hub diz que não há comparação, em vez de zeros', () => {
    expect(describeStatusCounts({ new: 0, changed: 0, same: 0, unknown: 3 })).toBe('sem comparação (pasta do prompt-hub não configurada)');
    expect(describeStatusCounts({ new: 1, changed: 2, same: 3, unknown: 0 })).toBe('1 novo(s), 2 alteram, 3 iguais');
  });
});

describe('folderName', () => {
  it('pega o último nome de caminhos Windows e Unix', () => {
    expect(folderName('D:\\Projetos\\api-preco\\')).toBe('api-preco');
    expect(folderName('/home/dev/api-preco')).toBe('api-preco');
  });
});
