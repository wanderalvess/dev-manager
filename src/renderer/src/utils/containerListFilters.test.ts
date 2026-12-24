import { describe, it, expect } from 'vitest';
import type { DockerContainerInfo } from '../../../shared/types';
import {
  containerEnvName,
  containerRole,
  isProblemContainer,
  filterContainerList,
  countContainerList,
  sortContainers,
  describeCriteria,
  describeNoContainers,
  isCriteriaActive,
  EMPTY_CRITERIA,
  OTHER_ENV,
  groupByEnvironment,
  autoEnvironmentGroup,
  toggleSelectVisible,
  countHiddenSelected
} from './containerListFilters';

const c = (names: string, state: DockerContainerInfo['state'] = 'running', status = 'Up', created = '2026-12-01'): DockerContainerInfo => ({
  id: names,
  names: `/${names}`,
  image: 'img',
  state,
  status,
  ports: '',
  created
});

const list = [
  c('wta-develop'),
  c('oracle-develop'),
  c('wsh-homologacao', 'exited', 'Exited (137) 2 hours ago', '2026-12-05'),
  c('oracle-homologacao', 'exited', 'Exited (0) 1 hour ago'),
  c('redis', 'restarting')
];

describe('containerEnvName / containerRole', () => {
  it('extrai o ambiente do prefixo INFR', () => {
    expect(containerEnvName('/oracle-develop')).toBe('develop');
    expect(containerEnvName('wsh-homolog-2')).toBe('homolog-2');
    expect(containerEnvName('redis')).toBeNull();
    expect(containerEnvName('wta-')).toBeNull();
  });

  it('papel pelo prefixo, depois pelo nome', () => {
    expect(containerRole('wta-x')).toBe('wta');
    expect(containerRole('meu-oracle-xe')).toBe('oracle');
    expect(containerRole('redis')).toBeNull();
  });
});

describe('isProblemContainer', () => {
  it('reiniciando e saída ≠ 0 são problema; saída 0 não', () => {
    expect(isProblemContainer(list[4])).toBe(true);
    expect(isProblemContainer(list[2])).toBe(true);
    expect(isProblemContainer(list[3])).toBe(false);
    expect(isProblemContainer(list[0])).toBe(false);
  });
});

describe('filterContainerList', () => {
  it('sem critério devolve tudo', () => {
    expect(filterContainerList(list, EMPTY_CRITERIA)).toHaveLength(5);
  });

  it('os parados do ambiente homologacao', () => {
    const out = filterContainerList(list, { ...EMPTY_CRITERIA, status: 'stopped', env: 'homologacao' });
    expect(out.map((x) => x.id)).toEqual(['wsh-homologacao', 'oracle-homologacao']);
  });

  it('tipo e ambiente Outros', () => {
    expect(filterContainerList(list, { ...EMPTY_CRITERIA, kind: 'other' }).map((x) => x.id)).toEqual(['redis']);
    expect(filterContainerList(list, { ...EMPTY_CRITERIA, env: OTHER_ENV }).map((x) => x.id)).toEqual(['redis']);
    expect(filterContainerList(list, { ...EMPTY_CRITERIA, kind: 'oracle' })).toHaveLength(2);
  });

  it('com problema + texto', () => {
    expect(filterContainerList(list, { ...EMPTY_CRITERIA, status: 'problem', text: 'wsh' }).map((x) => x.id)).toEqual([
      'wsh-homologacao'
    ]);
  });
});

describe('countContainerList', () => {
  it('conta estado, tipo e ambientes', () => {
    const n = countContainerList(list);
    expect(n.status).toEqual({ all: 5, running: 2, stopped: 3, problem: 2 });
    expect(n.kind).toEqual({ all: 5, oracle: 2, wta: 1, wsh: 1, other: 1 });
    expect(n.envs).toEqual([
      { name: 'develop', count: 2 },
      { name: 'homologacao', count: 2 }
    ]);
    expect(n.otherEnvCount).toBe(1);
  });
});

describe('sortContainers', () => {
  it('padrão: ambiente, depois oracle → wta → wsh, outros no fim', () => {
    expect(sortContainers(list, 'env').map((x) => x.id)).toEqual([
      'oracle-develop',
      'wta-develop',
      'oracle-homologacao',
      'wsh-homologacao',
      'redis'
    ]);
  });

  it('por CPU decrescente e mais recente', () => {
    const usage = (x: DockerContainerInfo) => (x.id === 'redis' ? { cpu: 50, memory: 1 } : { cpu: 1, memory: 1 });
    expect(sortContainers(list, 'cpu', usage)[0].id).toBe('redis');
    expect(sortContainers(list, 'recent')[0].id).toBe('wsh-homologacao');
  });

  it('não altera a entrada', () => {
    const copy = [...list];
    sortContainers(list, 'name');
    expect(list).toEqual(copy);
  });
});

describe('describeCriteria / isCriteriaActive', () => {
  it('resume os filtros ativos', () => {
    expect(isCriteriaActive(EMPTY_CRITERIA)).toBe(false);
    const crit = { text: ' wta ', status: 'stopped' as const, kind: 'all' as const, env: OTHER_ENV };
    expect(isCriteriaActive(crit)).toBe(true);
    expect(describeCriteria(crit)).toBe('texto "wta", estado Parados, ambiente Outros');
  });
});

describe('describeNoContainers', () => {
  it('fala da distro só quando há uma escolhida', () => {
    expect(describeNoContainers('Ubuntu', true).title).toContain('Ubuntu');
    expect(describeNoContainers('', true).title).toBe('Nenhum container no Docker do Windows');
  });
  it('Docker parado não vira lista vazia', () => {
    expect(describeNoContainers('Ubuntu', false).title).toContain('parado');
    expect(describeNoContainers('', false).description).toContain('Docker Desktop');
  });
});

describe('groupByEnvironment / autoEnvironmentGroup', () => {
  it('seções por ambiente, Outros no fim, com contagem de rodando', () => {
    const g = groupByEnvironment(list);
    expect(g.map((s) => [s.env, s.containers.length, s.running])).toEqual([
      ['develop', 2, 2],
      ['homologacao', 2, 0],
      [null, 1, 0]
    ]);
  });

  it('grupo sintético na ordem banco, WTA, WSH', () => {
    const all = [c('wsh-qa'), c('wta-qa'), c('oracle-qa'), c('wta-dev')];
    expect(autoEnvironmentGroup('qa', all)).toEqual({ id: 'auto-env:qa', name: 'qa', containers: ['oracle-qa', 'wta-qa', 'wsh-qa'] });
  });
});

describe('seleção em lote com filtro', () => {
  const visible = [list[0], list[1]];

  it('marca só os visíveis e preserva os ocultos', () => {
    const out = toggleSelectVisible(new Set(['redis']), visible);
    expect([...out].sort()).toEqual(['oracle-develop', 'redis', 'wta-develop']);
    expect(countHiddenSelected(out, visible)).toBe(1);
  });

  it('com todos os visíveis marcados, desmarca só eles', () => {
    const out = toggleSelectVisible(new Set(['redis', 'wta-develop', 'oracle-develop']), visible);
    expect([...out]).toEqual(['redis']);
  });

  it('lista visível vazia não muda nada', () => {
    expect([...toggleSelectVisible(new Set(['redis']), [])]).toEqual(['redis']);
  });
});
