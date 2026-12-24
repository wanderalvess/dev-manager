import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { SideListAction, SideListHeader, SideListRail } from './SideList';

describe('SideListHeader', () => {
  it('desenha título, ações, "Nova" e recolher, nesta ordem', () => {
    const html = renderToStaticMarkup(
      <SideListHeader
        title="Conexões"
        actions={<SideListAction label="Importar" icon={<i />} onClick={vi.fn()} />}
        onNew={{ label: 'Nova conexão', onClick: vi.fn() }}
        onCollapse={vi.fn()}
      />
    );
    const order = ['Conexões</h2>', 'aria-label="Importar"', 'aria-label="Nova conexão"', 'aria-label="Recolher lista"'].map((t) => html.indexOf(t));
    expect(order.every((i) => i >= 0)).toBe(true);
    expect([...order].sort((a, b) => a - b)).toEqual(order);
  });

  it('sem criação nem recolher, mostra só o título', () => {
    expect(renderToStaticMarkup(<SideListHeader title="Repositórios" />)).not.toContain('<button');
  });
});

describe('SideListRail', () => {
  it('põe expandir antes de criar e mostra o item aberto', () => {
    const html = renderToStaticMarkup(
      <SideListRail label="Conexões" onExpand={vi.fn()} onNew={{ label: 'Nova conexão', onClick: vi.fn() }} current="Oracle local" />
    );
    expect(html.indexOf('aria-label="Expandir lista"')).toBeLessThan(html.indexOf('aria-label="Nova conexão"'));
    expect(html).toContain('aria-expanded="false"');
    expect(html).toContain('Oracle local');
  });
});
