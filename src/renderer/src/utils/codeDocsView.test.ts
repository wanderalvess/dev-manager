import { describe, expect, it } from 'vitest';
import type { KbGeneratedDoc } from '../../../shared/knowledgeBaseTypes';
import { countByDocStatus, defaultSelection, stripFrontmatter } from './codeDocsView';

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
