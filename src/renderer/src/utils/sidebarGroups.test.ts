import { describe, expect, it } from 'vitest';
import { findGroupIdOfTab, isGroupOpen, parseOpenGroups } from './sidebarGroups';

const groups = [
  { id: 'favorites', items: [{ id: 'database' }] },
  { id: 'infra', items: [{ id: 'env' }, { id: 'karaf' }] }
];

describe('isGroupOpen', () => {
  it('abre só os Favoritos quando nada foi escolhido', () => {
    expect(isGroupOpen({}, 'favorites')).toBe(true);
    expect(isGroupOpen({}, 'infra')).toBe(false);
  });

  it('respeita o que a pessoa escolheu', () => {
    expect(isGroupOpen({ favorites: false, infra: true }, 'favorites')).toBe(false);
    expect(isGroupOpen({ favorites: false, infra: true }, 'infra')).toBe(true);
  });
});

describe('findGroupIdOfTab', () => {
  it('acha o grupo da página, inclusive quando ela está nos Favoritos', () => {
    expect(findGroupIdOfTab(groups, 'karaf')).toBe('infra');
    expect(findGroupIdOfTab(groups, 'database')).toBe('favorites');
  });

  it('devolve null para página fora dos grupos, como Configurações', () => {
    expect(findGroupIdOfTab(groups, 'settings')).toBeNull();
  });
});

describe('parseOpenGroups', () => {
  it('lê os grupos salvos e descarta valores que não são sim ou não', () => {
    expect(parseOpenGroups('{"infra":true,"qa":false,"dev":"sim"}')).toEqual({ infra: true, qa: false });
  });

  it('ignora conteúdo ausente ou inválido', () => {
    expect(parseOpenGroups(null)).toEqual({});
    expect(parseOpenGroups('{')).toEqual({});
    expect(parseOpenGroups('[true]')).toEqual({});
  });
});
