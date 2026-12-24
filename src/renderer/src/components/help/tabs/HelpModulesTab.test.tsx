import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { NAV_THEME_GROUPS } from '../../header/headerNavConfig';
import { getAppPage } from '../../../utils/appPages';
import { HelpModulesTab } from './HelpModulesTab';

const html = renderToStaticMarkup(
  <HelpModulesTab debugPort={5005} onNavigate={vi.fn()} handleOpenMcpDocs={vi.fn()} copyToClipboard={vi.fn()} copiedItem={null} />
).replaceAll('&amp;', '&');

const titles = Array.from(html.matchAll(/<h3[^>]*>([^<]+)<\/h3>/g), (match) => match[1]);

describe('Guia dos módulos', () => {
  it('tem um cartão por tela do menu, na mesma ordem; Qualidade é um cartão só, com um botão por tela', () => {
    const expected = NAV_THEME_GROUPS.flatMap((group) => (group.id === 'qa' ? [group.title] : group.items.map((page) => page.label)));
    expect(titles).toEqual([...expected, getAppPage('integrations').label, 'Servidor MCP']);
    for (const page of NAV_THEME_GROUPS.find((group) => group.id === 'qa')!.items) expect(html).toContain(`>${page.label}</button>`);
  });
});
