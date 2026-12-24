import { useMemo, useState } from 'react';
import { parseMarkdownBlocks } from '../../utils/markdownReaderParser';
import { computeReadingStats, extractHeadings } from '../../utils/markdownReaderToc';
import { useCopyToClipboard } from '../useCopyToClipboard';

export type MarkdownViewMode = 'formatted' | 'raw';
export type MarkdownFontSize = 'sm' | 'base' | 'lg';

const COPY_FEEDBACK_MS = 2000;
const COPY_ALL_KEY = 'all';

export const useMarkdownReader = (content: string) => {
  const [viewMode, setViewMode] = useState<MarkdownViewMode>('formatted');
  const [isFullscreen, setIsFullscreen] = useState<boolean>(false);
  const [fontSizeLevel, setFontSizeLevel] = useState<MarkdownFontSize>('base');
  const [searchTerm, setSearchTerm] = useState<string>('');
  const [isTocOpen, setIsTocOpen] = useState<boolean>(false);
  const { copy, copiedKey } = useCopyToClipboard(COPY_FEEDBACK_MS);
  const copiedAll = copiedKey === COPY_ALL_KEY;
  const copiedCodeIndex = copiedKey === null || copiedAll ? null : Number(copiedKey);

  const stats = useMemo(() => computeReadingStats(content), [content]);
  const headings = useMemo(() => extractHeadings(content), [content]);
  const blocks = useMemo(() => parseMarkdownBlocks(content), [content]);

  const handleCopyAll = () => {
    if (!content) return;
    void copy(content, COPY_ALL_KEY);
  };

  const handleCopyCodeBlock = (code: string, index: number) => {
    void copy(code, String(index));
  };

  const scrollToHeading = (id: string) => {
    const el = document.getElementById(id);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
      setIsTocOpen(false);
    }
  };

  return {
    viewMode,
    setViewMode,
    isFullscreen,
    setIsFullscreen,
    fontSizeLevel,
    setFontSizeLevel,
    searchTerm,
    setSearchTerm,
    isTocOpen,
    setIsTocOpen,
    copiedAll,
    copiedCodeIndex,
    stats,
    headings,
    blocks,
    handleCopyAll,
    handleCopyCodeBlock,
    scrollToHeading
  };
};
