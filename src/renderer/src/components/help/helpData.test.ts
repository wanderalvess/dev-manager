import { describe, it, expect, vi } from 'vitest';
import {
  getFaqList,
  OPTIONAL_DOWNLOADS,
  MCP_ADD_COMMAND
} from './helpData';
import { HELP_COMMON_PROBLEM_IDS } from '../../utils/helpOverviewRoles';

describe('helpData', () => {
  describe('OPTIONAL_DOWNLOADS and MCP_ADD_COMMAND', () => {
    it('should provide valid URLs for optional downloads', () => {
      expect(OPTIONAL_DOWNLOADS.ragModel).toContain('sentence-transformers-all-MiniLM-L6-v2');
      expect(OPTIONAL_DOWNLOADS.oracleInstantClient).toContain('oracle.com');
      expect(OPTIONAL_DOWNLOADS.vcRedist).toContain('aka.ms');
      expect(OPTIONAL_DOWNLOADS.ollama).toContain('ollama.com');
    });

    it('should provide the standard MCP command for Claude Code', () => {
      expect(MCP_ADD_COMMAND).toContain('claude mcp add hub-manager');
      expect(MCP_ADD_COMMAND).toContain('dev-manager-mcp.cmd');
    });
  });

  describe('getFaqList', () => {
    it('should generate the FAQ items with valid structure and tags', () => {
      const copyFn = vi.fn();
      const openLinkFn = vi.fn();
      const openMcpFn = vi.fn();

      const faqs = getFaqList({
        debugPort: 5005,
        webPort: 8888,
        sshPort: 8101,
        portalWebUrl: 'http://localhost:8888',
        consoleUrl: 'http://localhost:8888/system/console',
        onNavigate: vi.fn(),
        copyToClipboard: copyFn,
        copiedItem: null,
        handleOpenLink: openLinkFn,
        handleOpenMcpDocs: openMcpFn,
        appInfo: { appVersion: '1.23.0' }
      });

      expect(faqs.length).toBeGreaterThanOrEqual(33);
      expect(new Set(faqs.map((f) => f.id)).size).toBe(faqs.length);

      for (const faq of faqs) {
        expect(faq.id).toBeTruthy();
        expect(faq.question).toBeTruthy();
        expect(faq.category).toBeTruthy();
        expect(faq.answer).toBeDefined();
        expect(Array.isArray(faq.tags)).toBe(true);
        expect(faq.tags.length).toBeGreaterThan(0);
      }
    });

    it('should keep every "Problemas mais comuns" id pointing at a real FAQ', () => {
      const faqs = getFaqList({
        debugPort: 5005,
        webPort: 8888,
        sshPort: 8101,
        portalWebUrl: 'http://localhost:8888',
        consoleUrl: 'http://localhost:8888/system/console',
        copyToClipboard: vi.fn(),
        copiedItem: null,
        handleOpenLink: vi.fn(),
        handleOpenMcpDocs: vi.fn()
      });
      const ids = new Set(faqs.map((f) => f.id));
      for (const id of HELP_COMMON_PROBLEM_IDS) expect(ids.has(id)).toBe(true);
    });

    it('should interpolate custom ports into questions and tags', () => {
      const faqs = getFaqList({
        debugPort: 9999,
        webPort: 7777,
        sshPort: 6666,
        portalWebUrl: 'http://localhost:7777',
        consoleUrl: 'http://localhost:7777/system/console',
        copyToClipboard: vi.fn(),
        copiedItem: null,
        handleOpenLink: vi.fn(),
        handleOpenMcpDocs: vi.fn()
      });

      const intellijFaq = faqs.find((f) => f.id === 'intellij-debug');
      expect(intellijFaq?.question).toContain('9999');
      expect(intellijFaq?.tags).toContain('9999');

      const portFaq = faqs.find((f) => f.id === 'port-in-use');
      expect(portFaq?.question).toContain(':7777');
      expect(portFaq?.question).toContain(':6666');
      expect(portFaq?.question).toContain(':9999');
      expect(portFaq?.tags).toContain('7777');
      expect(portFaq?.tags).toContain('6666');
      expect(portFaq?.tags).toContain('9999');
    });
  });
});
