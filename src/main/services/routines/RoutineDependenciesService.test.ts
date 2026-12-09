import { describe, expect, it, vi } from 'vitest';
import { RoutineDependenciesService, type WtaAccess } from './RoutineDependenciesService';

const mig = (nome: string, over: Record<string, unknown> = {}) => ({
  nome,
  descricao: `desc ${nome}`,
  tipo: 'T',
  versao: '2.1.01.000',
  versaoAtual: '00.00.00.000',
  updatable: true,
  ...over
});

const json = (body: unknown, status = 200) =>
  ({ ok: status >= 200 && status < 300, status, json: async () => body }) as unknown as Response;

function setup(handler: (url: string, init: RequestInit) => Response, access: Partial<WtaAccess> = {}) {
  const calls: { url: string; init: RequestInit }[] = [];
  const fetchFn = vi.fn(async (url: string | URL | Request, init?: RequestInit) => {
    calls.push({ url: String(url), init: init ?? {} });
    return handler(String(url), init ?? {});
  }) as unknown as typeof fetch;
  const wta: WtaAccess = {
    getWtaUrl: () => 'http://localhost:8889/',
    getAuthToken: () => 'suukie=TOKEN',
    login: async () => null,
    ...access
  };
  return { service: new RoutineDependenciesService(wta, fetchFn), calls };
}

const searchHandler = (state: Record<string, ReturnType<typeof mig>>) => (url: string, init: RequestInit) => {
  if (url.includes('/migrations/search')) {
    const nome = decodeURIComponent(/nome=([^&]+)/.exec(url)![1]);
    return json(state[nome] ? [state[nome]] : []);
  }
  if (url.includes('/database/update')) {
    const body = JSON.parse(String(init.body)) as { nome: string };
    state[body.nome] = { ...state[body.nome], versaoAtual: state[body.nome].versao };
    return json({});
  }
  return json({}, 404);
};

describe('RoutineDependenciesService', () => {
  it('consulta cada objeto, manda cookie e Bearer sem o prefixo suukie= e normaliza a URL', async () => {
    const state = { LOGISTICA: mig('LOGISTICA'), 'PERMISSAO_ACESSO.930': mig('PERMISSAO_ACESSO.930', { versaoAtual: '2.1.01.000' }) };
    const { service, calls } = setup(searchHandler(state));
    const res = await service.getDependencies('814');

    expect(res.success).toBe(true);
    expect(res.items.map((m) => m.nome)).toEqual(['LOGISTICA', 'PERMISSAO_ACESSO.930']);
    expect(calls[0].url).toBe('http://localhost:8889/winthor/ferramenta/servidor/v1/migrations/search?versao-winthor=Latest&nome=LOGISTICA&page=0&size=25');
    expect(calls[1].url).toContain('nome=PERMISSAO_ACESSO.930');
    const headers = calls[0].init.headers as Record<string, string>;
    expect(headers.Cookie).toBe('suukie=TOKEN');
    expect(headers.Authorization).toBe('Bearer TOKEN');
  });

  it('lista o que o WTA não retornou e usa só o nome exato', async () => {
    const { service } = setup(() => json([mig('LOGISTICA_OUTRO')]));
    const res = await service.getDependencies('814');
    expect(res.items).toEqual([]);
    expect(res.notFound).toEqual(['LOGISTICA', 'PERMISSAO_ACESSO.930']);
  });

  it('atualiza só os pendentes e atualizáveis, sem mandar $selected', async () => {
    const state = {
      LOGISTICA: mig('LOGISTICA'),
      'PERMISSAO_ACESSO.930': mig('PERMISSAO_ACESSO.930', { versaoAtual: '2.1.01.000' })
    };
    const { service, calls } = setup(searchHandler(state));
    const res = await service.updateDependencies('814');

    expect(res).toMatchObject({ success: true, updated: ['LOGISTICA'], failed: [] });
    const posts = calls.filter((c) => c.init.method === 'POST');
    expect(posts).toHaveLength(1);
    expect(posts[0].url).toContain('/database/update?versao-winthor=Latest');
    expect(JSON.parse(String(posts[0].init.body))).not.toHaveProperty('$selected');
  });

  it('não atualiza nada quando já está tudo na versão', async () => {
    const state = { LOGISTICA: mig('LOGISTICA', { versaoAtual: '2.1.01.000' }), 'PERMISSAO_ACESSO.930': mig('PERMISSAO_ACESSO.930', { versaoAtual: '2.1.01.000' }) };
    const { service, calls } = setup(searchHandler(state));
    const res = await service.updateDependencies('814');
    expect(res.message).toMatch(/Nenhum objeto pendente/);
    expect(calls.some((c) => c.init.method === 'POST')).toBe(false);
  });

  it('em 401 refaz o login uma vez e repete com o token novo', async () => {
    let first = true;
    const login = vi.fn(async () => 'NOVO');
    const { service, calls } = setup((url) => {
      if (first) {
        first = false;
        return json({}, 401);
      }
      return json(url.includes('LOGISTICA') ? [mig('LOGISTICA')] : []);
    }, { login });
    const res = await service.getDependencies('814');

    expect(res.success).toBe(true);
    expect(login).toHaveBeenCalledTimes(1);
    expect((calls[1].init.headers as Record<string, string>).Authorization).toBe('Bearer NOVO');
  });

  it('reporta recusa do WTA, falha de rede e falha parcial da atualização', async () => {
    expect((await setup(() => json({}, 500)).service.getDependencies('814')).message).toMatch(/HTTP 500/);

    const down = setup(() => {
      throw new Error('ECONNREFUSED');
    });
    expect((await down.service.getDependencies('814')).message).toMatch(/WTA inacessível: ECONNREFUSED/);

    const state = { LOGISTICA: mig('LOGISTICA'), 'PERMISSAO_ACESSO.930': mig('PERMISSAO_ACESSO.930') };
    const partial = setup((url, init) => (url.includes('/database/update') && JSON.parse(String(init.body)).nome === 'LOGISTICA' ? json({}, 500) : searchHandler(state)(url, init)));
    const res = await partial.service.updateDependencies('814');
    expect(res).toMatchObject({ success: false, updated: ['PERMISSAO_ACESSO.930'], failed: [{ nome: 'LOGISTICA', error: 'HTTP 500' }] });
  });

  it('recusa rotina desconhecida ou código que não é número, sem chamar o WTA', async () => {
    const { service, calls } = setup(() => json([]));
    for (const routine of ['999', 'constructor', '__proto__', '814; rm', '']) {
      const res = await service.getDependencies(routine);
      expect(res.success).toBe(false);
      expect(res.message).toMatch(/Sem dependências conhecidas/);
    }
    expect(calls).toHaveLength(0);
  });

  it('recusa URL do WTA insegura (metadados de nuvem) sem enviar o token', async () => {
    const { service, calls } = setup(() => json([]), { getWtaUrl: () => 'http://169.254.169.254/latest' });
    const res = await service.getDependencies('814');
    expect(res.success).toBe(false);
    expect(res.message).toMatch(/inválida ou insegura/);
    expect(calls).toHaveLength(0);
  });
});
