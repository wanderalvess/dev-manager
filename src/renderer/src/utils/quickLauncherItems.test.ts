import { beforeEach, describe, it, expect, vi } from 'vitest';
import type { GitProjectInfo, RoutineItem } from '../../../shared/types';
import { onGitRepoRequested } from './gitDeepLink';
import { buildQuickLauncherItems, applyQuickLauncherMatch, launchAndReport } from './quickLauncherItems';
import { buildQuickLauncherActions } from './quickLauncherActions';

const routine = (partial: Partial<RoutineItem>): RoutineItem => ({
  id: '801',
  name: 'Pedido',
  module: 'Vendas',
  fullPath: 'C:\\r\\801.exe',
  sizeMb: '1 MB',
  isFavorite: false,
  ...partial
});

const project = (partial: Partial<GitProjectInfo>): GitProjectInfo =>
  ({ name: 'api', path: 'C:\\api', currentBranch: 'main', branches: [], isAzure: false, ...partial }) as GitProjectInfo;

const setup = () => {
  const handlers = { onNavigate: vi.fn(), onRefreshAll: vi.fn(), onClose: vi.fn() };
  return { handlers, openRoutine: vi.fn() };
};

beforeEach(() => vi.stubGlobal('window', new EventTarget()));

describe('buildQuickLauncherActions', () => {
  it('mantém os atalhos Alt+N alinhados com App/Header', () => {
    const { handlers } = setup();
    const badges = Object.fromEntries(
      buildQuickLauncherActions(handlers).map((a) => [a.id, a.badge])
    );
    expect(badges).toMatchObject({
      'act-env': 'Alt+1',
      'act-database': 'Alt+2',
      'act-containers': 'Alt+3',
      'act-deploy': 'Alt+4',
      'act-git': 'Alt+5',
      'act-routines': 'Alt+6',
      'act-docs': 'Alt+7',
      'act-logs': 'Alt+8',
      'act-apm': 'Alt+0',
      'act-quality': 'Alt+Q',
      'act-http-client': 'Alt+9',
      'act-help': 'Alt+H'
    });
    expect(badges['act-settings']).toBeUndefined();
    expect(badges['act-refresh']).toBeUndefined();
  });

  it('navega e fecha ao selecionar uma ação', () => {
    const { handlers } = setup();
    void buildQuickLauncherActions(handlers)[0].onSelect();
    expect(handlers.onNavigate).toHaveBeenCalledWith('env');
    expect(handlers.onClose).toHaveBeenCalled();
  });
});

describe('buildQuickLauncherItems', () => {
  it('sem busca: ações, rotinas e repositórios na ordem original', () => {
    const { handlers, openRoutine } = setup();
    const items = buildQuickLauncherItems({
      ...handlers,
      openRoutine,
      search: '  ',
      routines: [routine({})],
      projects: [project({ uncommittedCount: 2 })]
    });
    expect(items).toHaveLength(31);
    expect(items[29].id).toBe('rt-801');
    expect(items[30].id).toBe('repo-C:\\api');
    expect(items[30].subtitle).toBe('Branch: main (2 alterações)');
  });

  it('filtra por busca e ordena por score decrescente', () => {
    const { handlers, openRoutine } = setup();
    const items = buildQuickLauncherItems({
      ...handlers,
      openRoutine,
      search: 'deploy',
      routines: [],
      projects: []
    });
    expect(items.length).toBeGreaterThan(0);
    expect(items.length).toBeLessThan(14);
    const scores = items.map((i) => i.score ?? 0);
    expect(scores).toEqual([...scores].sort((a, b) => b - a));
  });

  it('rotina fecha a busca e vai para a conferência do banco, sem abrir direto', () => {
    const { handlers, openRoutine } = setup();
    const target = routine({ isFavorite: true });
    const rt = buildQuickLauncherItems({ ...handlers, openRoutine, search: '', routines: [target], projects: [] }).find((i) => i.id === 'rt-801')!;
    expect(rt.isFavorite).toBe(true);
    void rt.onSelect();
    expect(openRoutine).toHaveBeenCalledWith(target);
    expect(handlers.onClose).toHaveBeenCalled();
  });

  it('repositório abre a tela Git já nele', () => {
    const { handlers, openRoutine } = setup();
    const items = buildQuickLauncherItems({ ...handlers, openRoutine, search: '', routines: [], projects: [project({})] });
    void items.at(-1)!.onSelect();
    const listener = vi.fn();
    onGitRepoRequested(listener)();
    expect(listener).toHaveBeenCalledWith('C:\\api');
    expect(handlers.onNavigate).toHaveBeenCalledWith('git');
  });

  it('esconde páginas desligadas e, com Rotinas/Git desligados, as rotinas e os repositórios', () => {
    const { handlers, openRoutine } = setup();
    const items = buildQuickLauncherItems({
      ...handlers,
      openRoutine,
      search: '',
      routines: [routine({})],
      projects: [project({})],
      disabledModules: ['apm', 'routines', 'git']
    });
    const ids = items.map((i) => i.id);
    expect(ids).not.toContain('act-apm');
    expect(ids).not.toContain('act-routines');
    expect(ids).not.toContain('act-git');
    expect(items.every((i) => i.category === 'action')).toBe(true);
    expect(ids).toContain('act-env');
    expect(ids).toContain('act-help');
    expect(ids).toContain('act-settings');
  });
});

describe('applyQuickLauncherMatch', () => {
  it('retorna o item intacto sem query e null quando não casa', () => {
    const { handlers } = setup();
    const item = buildQuickLauncherActions(handlers)[0];
    expect(applyQuickLauncherMatch('', item)).toBe(item);
    expect(applyQuickLauncherMatch('zzzzqqqq', item)).toBeNull();
  });
});

describe('launchAndReport', () => {
  it('abre pelo caminho completo e não avisa nada quando dá certo', async () => {
    const launchRoutine = vi.fn().mockResolvedValue({ success: true });
    const onLaunchError = vi.fn();
    expect(await launchAndReport(routine({}), { launchRoutine, onLaunchError })).toBe(true);
    expect(launchRoutine).toHaveBeenCalledWith('C:\\r\\801.exe');
    expect(onLaunchError).not.toHaveBeenCalled();
  });

  it('rotina que não abre diz o motivo, venha ele na resposta ou numa exceção', async () => {
    const onLaunchError = vi.fn();
    const refused = vi.fn().mockResolvedValue({ success: false, message: 'O Karaf está parado.' });
    expect(await launchAndReport(routine({}), { launchRoutine: refused, onLaunchError })).toBe(false);
    expect(onLaunchError).toHaveBeenLastCalledWith('A rotina 801 não abriu. O Karaf está parado.');

    const thrown = vi.fn().mockRejectedValue(new Error('sem resposta'));
    expect(await launchAndReport(routine({}), { launchRoutine: thrown, onLaunchError })).toBe(false);
    expect(onLaunchError).toHaveBeenLastCalledWith('A rotina 801 não abriu. sem resposta');
  });

  it('rotina aceita que parou num aviso, ou sem janela confirmada, avisa; aberta, não', async () => {
    for (const [kind, calls] of [['notice', 1], ['loaded', 1], ['opened', 0]] as const) {
      const launchRoutine = vi.fn().mockResolvedValue({ success: true, message: 'texto', outcome: { kind, detail: '' } });
      const onLaunchError = vi.fn();
      expect(await launchAndReport(routine({}), { launchRoutine, onLaunchError })).toBe(true);
      expect(onLaunchError).toHaveBeenCalledTimes(calls);
    }
  });
});
