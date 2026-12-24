import { createRef } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { Star } from 'lucide-react';
import { describe, expect, it, vi } from 'vitest';
import type { QuickLauncherItem } from '../../utils/quickLauncherActions';
import { QuickLauncherList } from './QuickLauncherList';
import { QuickLauncherSearchBar } from './QuickLauncherSearchBar';

const item = (id: string): QuickLauncherItem => ({ id, category: 'action', title: id, icon: Star, onSelect: vi.fn() });
const bar = (activeIndex: number | null) =>
  renderToStaticMarkup(<QuickLauncherSearchBar search="git" onSearchChange={vi.fn()} onKeyDown={vi.fn()} inputRef={createRef()} activeIndex={activeIndex} />);
const list = (items: QuickLauncherItem[]) =>
  renderToStaticMarkup(<QuickLauncherList items={items} selectedIndex={1} search="git" listRef={createRef()} onHover={vi.fn()} />);

describe('acessibilidade da busca rápida', () => {
  it('o campo aponta para a lista e para o item selecionado, que existem', () => {
    const input = bar(1);
    const html = list([item('a'), item('b')]);
    const controls = /aria-controls="([^"]+)"/.exec(input)?.[1];
    const active = /aria-activedescendant="([^"]+)"/.exec(input)?.[1];
    expect(input).toContain('role="combobox"');
    expect(input).toContain('aria-label="Limpar busca"');
    expect(html).toContain(`id="${controls}" role="listbox"`);
    expect(html).toMatch(new RegExp(`id="${active}"[^>]*aria-selected="true"`));
    expect(html.match(/aria-selected="true"/g)).toHaveLength(1);
  });

  it('sem resultado, não aponta para item nenhum', () => {
    expect(bar(null)).not.toContain('aria-activedescendant');
    expect(bar(null)).toContain('aria-expanded="false"');
    expect(list([])).toContain('role="status"');
  });
});
