import { beforeEach, describe, it, expect, vi } from 'vitest';
import type { GitProjectInfo, RoutineItem } from '../../../shared/types';
import { onGitRepoRequested } from './gitDeepLink';
import { buildQuickLauncherItems, applyQuickLauncherMatch } from './quickLauncherItems';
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
  const handlers = { onNavigate: vi.fn(), onRefreshAll: vi.fn(), onClose: vi.fn(), onLaunchError: vi.fn() };
  const launchRoutine = vi.fn().mockResolvedValue({ success: true });
  return { handlers, launchRoutine };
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
    const { handlers, launchRoutine } = setup();
    const items = buildQuickLauncherItems({
      ...handlers,
      launchRoutine,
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
    const { handlers, launchRoutine } = setup();
    const items = buildQuickLauncherItems({
      ...handlers,
      launchRoutine,
      search: 'deploy',
      routines: [],
      projects: []
    });
    expect(items.length).toBeGreaterThan(0);
    expect(items.length).toBeLessThan(14);
    const scores = items.map((i) => i.score ?? 0);
    expect(scores).toEqual([...scores].sort((a, b) => b - a));
  });

  const selectRoutine = async ({ handlers, launchRoutine }: ReturnType<typeof setup>) => {
    const items = buildQuickLauncherItems({ ...handlers, launchRoutine, search: '', routines: [routine({ isFavorite: true })], projects: [] });
    const rt = items.find((i) => i.id === 'rt-801')!;
    expect(rt.isFavorite).toBe(true);
    await rt.onSelect();
  };

  it('rotina lança o executável e fecha, sem aviso', async () => {
    const ctx = setup();
    await selectRoutine(ctx);
    expect(ctx.launchRoutine).toHaveBeenCalledWith('C:\\r\\801.exe');
    expect(ctx.handlers.onClose).toHaveBeenCalled();
    expect(ctx.handlers.onLaunchError).not.toHaveBeenCalled();
  });

  it('rotina que não abre diz o motivo, venha ele na resposta ou numa exceção', async () => {
    const refused = setup();
    refused.launchRoutine.mockResolvedValue({ success: false, message: 'O Karaf está parado.' });
    await selectRoutine(refused);
    expect(refused.handlers.onLaunchError).toHaveBeenCalledWith('A rotina 801 não abriu. O Karaf está parado.');
    expect(refused.handlers.onClose).toHaveBeenCalled();

    const thrown = setup();
    thrown.launchRoutine.mockRejectedValue(new Error('sem resposta'));
    await selectRoutine(thrown);
    expect(thrown.handlers.onLaunchError).toHaveBeenCalledWith('A rotina 801 não abriu. sem resposta');
    expect(thrown.handlers.onClose).toHaveBeenCalled();
  });

  it('rotina aceita que parou num aviso, ou sem janela confirmada, avisa; aberta, não', async () => {
    for (const [kind, calls] of [['notice', 1], ['loaded', 1], ['opened', 0]] as const) {
      const ctx = setup();
      ctx.launchRoutine.mockResolvedValue({ success: true, message: 'texto', outcome: { kind, detail: '' } });
      await selectRoutine(ctx);
      expect(ctx.handlers.onLaunchError).toHaveBeenCalledTimes(calls);
    }
  });

  it('repositório abre a tela Git já nele', () => {
    const { handlers, launchRoutine } = setup();
    const items = buildQuickLauncherItems({ ...handlers, launchRoutine, search: '', routines: [], projects: [project({})] });
    void items.at(-1)!.onSelect();
    const listener = vi.fn();
    onGitRepoRequested(listener)();
    expect(listener).toHaveBeenCalledWith('C:\\api');
    expect(handlers.onNavigate).toHaveBeenCalledWith('git');
  });

  it('esconde páginas desligadas e, com Rotinas/Git desligados, as rotinas e os repositórios', () => {
    const { handlers, launchRoutine } = setup();
    const items = buildQuickLauncherItems({
      ...handlers,
      launchRoutine,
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
