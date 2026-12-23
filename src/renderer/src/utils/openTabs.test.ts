import { describe, expect, it } from 'vitest';
import { addTab, closeOtherTabs, closeTab, closeTabsToTheRight, moveTab, parseStoredTabs, splitTabs } from './openTabs';

const tabs = ['env', 'karaf', 'logs', 'database'];

describe('addTab', () => {
  it('abre a aba nova ao lado da que estava ativa', () => {
    expect(addTab(tabs, 'git', 'karaf')).toEqual(['env', 'karaf', 'git', 'logs', 'database']);
  });

  it('não duplica uma página já aberta', () => {
    expect(addTab(tabs, 'logs', 'env')).toEqual(tabs);
  });

  it('põe no fim quando a ativa não está na faixa', () => {
    expect(addTab(['env'], 'git', 'help')).toEqual(['env', 'git']);
  });
});

describe('closeTab', () => {
  it('ao fechar a ativa, vai para a vizinha da direita', () => {
    expect(closeTab(tabs, 'karaf', 'karaf')).toEqual({ tabs: ['env', 'logs', 'database'], active: 'logs' });
  });

  it('ao fechar a última posição ativa, vai para a da esquerda', () => {
    expect(closeTab(tabs, 'database', 'database').active).toBe('logs');
  });

  it('fechar outra aba não troca de página', () => {
    expect(closeTab(tabs, 'env', 'logs').active).toBe('logs');
  });

  it('não fecha a única aba', () => {
    expect(closeTab(['env'], 'env', 'env')).toEqual({ tabs: ['env'], active: 'env' });
  });
});

describe('fechar várias', () => {
  it('fechar as outras deixa só a escolhida, já ativa', () => {
    expect(closeOtherTabs(tabs, 'logs')).toEqual({ tabs: ['logs'], active: 'logs' });
  });

  it('fechar as da direita só troca de página se a ativa for junto', () => {
    expect(closeTabsToTheRight(tabs, 'karaf', 'env')).toEqual({ tabs: ['env', 'karaf'], active: 'env' });
    expect(closeTabsToTheRight(tabs, 'karaf', 'database').active).toBe('karaf');
  });
});

describe('moveTab', () => {
  it('leva a aba para a posição da outra, nos dois sentidos', () => {
    expect(moveTab(tabs, 'database', 'karaf')).toEqual(['env', 'database', 'karaf', 'logs']);
    expect(moveTab(tabs, 'env', 'logs')).toEqual(['karaf', 'logs', 'env', 'database']);
  });
});

describe('splitTabs', () => {
  it('manda o excedente para o "+N"', () => {
    expect(splitTabs(tabs, 'env', 2)).toEqual({ visible: ['env', 'karaf'], hidden: ['logs', 'database'] });
  });

  it('mantém a ativa visível no último lugar', () => {
    expect(splitTabs(tabs, 'database', 2)).toEqual({ visible: ['env', 'database'], hidden: ['karaf', 'logs'] });
  });
});

describe('parseStoredTabs', () => {
  it('descarta páginas desconhecidas, repetidas e conteúdo inválido', () => {
    const known = (id: string) => tabs.includes(id);
    expect(parseStoredTabs('["env","x","env",3,"logs"]', known)).toEqual(['env', 'logs']);
    expect(parseStoredTabs('{}', known)).toEqual([]);
    expect(parseStoredTabs('[', known)).toEqual([]);
    expect(parseStoredTabs(null, known)).toEqual([]);
  });
});
