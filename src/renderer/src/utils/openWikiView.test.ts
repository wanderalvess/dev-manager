import { describe, expect, it } from 'vitest';
import { describeOpenWiki, formatOpenWikiDate } from './openWikiView';
import { isOpenWikiNonDoc } from '../../../shared/openWiki';

describe('openWikiView', () => {
  it('resume páginas e data dos arquivos', () => {
    const local = new Date(2026, 11, 18, 10, 0, 0).toISOString();
    expect(describeOpenWiki({ path: 'C:\\r\\openwiki', pages: 12, updatedAt: local })).toBe('12 páginas · arquivos de 18/12/2026');
    expect(describeOpenWiki({ path: 'C:\\r\\openwiki', pages: 1, updatedAt: null })).toBe('1 página');
  });

  it('ignora data ilegível', () => {
    expect(formatOpenWikiDate('não é data')).toBe('');
    expect(formatOpenWikiDate(null)).toBe('');
  });
});

describe('isOpenWikiNonDoc', () => {
  it('só log.md e INSTRUCTIONS.md da raiz ficam de fora', () => {
    expect(isOpenWikiNonDoc('log.md')).toBe(true);
    expect(isOpenWikiNonDoc('INSTRUCTIONS.md')).toBe(true);
    expect(isOpenWikiNonDoc('sub/log.md')).toBe(false);
    expect(isOpenWikiNonDoc('index.md')).toBe(false);
  });
});
