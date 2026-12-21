import { describe, expect, it } from 'vitest';
import {
  availableBranchFilters,
  classifyBranch,
  filterByBranch,
  isReleasePeriodActive,
  latestPerBranch,
  normalizeBranchName
} from './azureBranchFilter';

const config = { supportBranch: 'support/38.0', releaseBranch: 'release/39.0', releaseStart: '2026-12-01', releaseEnd: '2026-12-31' };
const day = (iso: string) => new Date(`${iso}T12:00:00`);

describe('normalizeBranchName', () => {
  it('tira o prefixo refs/heads e os espaços', () => {
    expect(normalizeBranchName(' refs/heads/support/38.0 ')).toBe('support/38.0');
    expect(normalizeBranchName(undefined)).toBe('');
  });
});

describe('classifyBranch', () => {
  it('reconhece master, main e develop', () => {
    expect(classifyBranch('refs/heads/master', config)).toBe('master');
    expect(classifyBranch('main', config)).toBe('master');
    expect(classifyBranch('Develop', config)).toBe('develop');
  });

  it('com suporte configurado, só ele conta como suporte', () => {
    expect(classifyBranch('support/38.0', config)).toBe('support');
    expect(classifyBranch('support/37.0', config)).toBeNull();
  });

  it('sem suporte configurado, qualquer support/* conta', () => {
    expect(classifyBranch('support/37.0', {})).toBe('support');
    expect(classifyBranch('release/39.0', {})).toBe('release');
  });

  it('feature e dev são descartadas', () => {
    expect(classifyBranch('feature/abc', config)).toBeNull();
    expect(classifyBranch('dev/fulano', config)).toBeNull();
    expect(classifyBranch('', config)).toBeNull();
  });
});

describe('isReleasePeriodActive', () => {
  it('vale só dentro do período, com as pontas inclusas', () => {
    expect(isReleasePeriodActive(config, day('2026-12-01'))).toBe(true);
    expect(isReleasePeriodActive(config, day('2026-12-31'))).toBe(true);
    expect(isReleasePeriodActive(config, day('2026-11-30'))).toBe(false);
    expect(isReleasePeriodActive(config, day('2027-01-01'))).toBe(false);
  });

  it('sem nenhuma data o botão fica escondido; com uma só, o período é aberto do outro lado', () => {
    expect(isReleasePeriodActive({}, day('2026-12-20'))).toBe(false);
    expect(isReleasePeriodActive({ releaseStart: '2026-12-01' }, day('2027-03-01'))).toBe(true);
    expect(isReleasePeriodActive({ releaseEnd: '2026-12-01' }, day('2026-12-20'))).toBe(false);
  });

  it('data inválida é ignorada', () => {
    expect(isReleasePeriodActive({ releaseStart: 'ontem' }, day('2026-12-20'))).toBe(false);
  });
});

describe('availableBranchFilters', () => {
  it('release só entra no período', () => {
    expect(availableBranchFilters(config, day('2026-12-20'))).toEqual(['master', 'support', 'release']);
    expect(availableBranchFilters(config, day('2027-02-01'))).toEqual(['master', 'support']);
  });
});

describe('filterByBranch', () => {
  const builds = [
    { id: 1, branch: 'refs/heads/master' },
    { id: 2, branch: 'refs/heads/support/38.0' },
    { id: 3, branch: 'refs/heads/support/37.0' },
    { id: 4, branch: 'refs/heads/release/39.0' },
    { id: 5, branch: 'refs/heads/develop' },
    { id: 6, branch: 'refs/heads/feature/x' },
    { id: 7, branch: undefined }
  ];
  const ids = (key: Parameters<typeof filterByBranch>[2], when = '2026-12-20') =>
    filterByBranch(builds, (b) => b.branch, key, config, day(when)).map((b) => b.id);

  it('"all" mantém master, suporte, develop e release no período; sem branch também fica', () => {
    expect(ids('all')).toEqual([1, 2, 4, 5, 7]);
  });

  it('fora do período a release some até do "all"', () => {
    expect(ids('all', '2027-02-01')).toEqual([1, 2, 5, 7]);
    expect(ids('release', '2027-02-01')).toEqual([]);
  });

  it('um botão mostra só aquele tipo', () => {
    expect(ids('master')).toEqual([1]);
    expect(ids('support')).toEqual([2]);
    expect(ids('release')).toEqual([4]);
  });

  it('"any" não filtra nada', () => {
    expect(ids('any')).toHaveLength(builds.length);
  });
});

describe('latestPerBranch', () => {
  const item = (id: number, branch: string | undefined, createdOn?: string) => ({ id, branch, createdOn });
  const run = (list: ReturnType<typeof item>[]) =>
    latestPerBranch(list, (i) => i.branch, (i) => i.createdOn).map((i) => i.id);

  it('mantém a mais recente de cada branch, na ordem original', () => {
    const list = [
      item(1, 'main', '2026-12-10T15:29:00Z'),
      item(2, 'support/38.0', '2026-12-09T10:00:00Z'),
      item(3, 'main', '2026-12-02T18:40:00Z')
    ];
    expect(run(list)).toEqual([1, 2]);
  });

  it('escolhe pela data mesmo com a lista fora de ordem', () => {
    expect(run([item(1, 'main', '2026-12-02T00:00:00Z'), item(2, 'main', '2026-12-10T00:00:00Z')])).toEqual([2]);
  });

  it('trata refs/heads/ e maiúsculas como a mesma branch', () => {
    expect(run([item(1, 'refs/heads/Main', '2026-12-10T00:00:00Z'), item(2, 'main', '2026-12-01T00:00:00Z')])).toEqual([1]);
  });

  it('sem data vale o primeiro da lista', () => {
    expect(run([item(1, 'main'), item(2, 'main')])).toEqual([1]);
  });

  it('lista vazia devolve vazia', () => {
    expect(run([])).toEqual([]);
  });
});
