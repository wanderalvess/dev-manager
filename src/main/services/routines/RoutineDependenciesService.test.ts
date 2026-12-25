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

function setup(handler: (url: string, init: RequestInit) => Response, access: Partial<WtaAccess> = {}, recheckMs = 1) {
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
  return { service: new RoutineDependenciesService(wta, fetchFn, recheckMs), calls };
}

/** WTA de mentira: busca por trecho, em páginas de 25, e a atualização muda a versão instalada. */
const wtaHandler = (db: ReturnType<typeof mig>[]) => (url: string, init: RequestInit) => {
  if (url.includes('/migrations/search')) {
    const q = new URL(url).searchParams;
    const rows = db.filter((m) => m.nome.toUpperCase().includes(q.get('nome')!.toUpperCase()));
    const start = Number(q.get('page')) * 25;
    return json(rows.slice(start, start + 25));
  }
  const body: unknown = JSON.parse(String(init.body));
  if (!Array.isArray(body)) return json({}, 400);
  const target = db.find((m) => m.nome === (body[0] as { nome: string }).nome)!;
  target.versaoAtual = target.versao;
  return json({});
};

const posts = (calls: { init: RequestInit }[]) => calls.filter((c) => c.init.method === 'POST');

describe('RoutineDependenciesService', () => {
  it('busca vazia lista tudo em páginas, com cookie e Bearer sem o prefixo suukie=', async () => {
    const db = Array.from({ length: 30 }, (_, i) => mig(`OBJ_${i}`));
    const { service, calls } = setup(wtaHandler(db));
    const first = await service.search('');
    expect(first).toMatchObject({ success: true, page: 0, hasMore: true });
    expect(first.items).toHaveLength(25);
    expect(await service.search('', 1)).toMatchObject({ page: 1, hasMore: false, items: db.slice(25) });

    expect(calls[0].url).toBe('http://localhost:8889/winthor/ferramenta/servidor/v1/migrations/search?versao-winthor=Latest&nome=&page=0&size=25');
    const headers = calls[0].init.headers as Record<string, string>;
    expect(headers.Cookie).toBe('suukie=TOKEN');
    expect(headers.Authorization).toBe('Bearer TOKEN');
  });

  it('aceita vários nomes, sem repetir, com o nome exato primeiro', async () => {
    const { service } = setup(wtaHandler([mig('PCMOVCOMPLE'), mig('PCMOV'), mig('PCNFENT'), mig('OUTRO')]));
    const res = await service.search('PCMOV, PCNFENT PCMOVCOMP');
    expect(res.items.map((m) => m.nome)).toEqual(['PCMOV', 'PCNFENT', 'PCMOVCOMPLE']);
  });

  it('atualiza só os escolhidos, com o objeto do WTA, e confere a versão depois', async () => {
    const { service, calls } = setup(wtaHandler([mig('PCMOV'), mig('PCMOVCOMPLE')]));
    const res = await service.update(['PCMOV', 'PCMOV']);
    expect(res).toMatchObject({ success: true, updated: ['PCMOV'], failed: [], items: [{ nome: 'PCMOV', versaoAtual: '2.1.01.000' }] });
    expect(posts(calls)).toHaveLength(1);
    expect(JSON.parse(String(posts(calls)[0].init.body))).toEqual([mig('PCMOV')]);
  });

  it('acha o nome exato mesmo depois da primeira página', async () => {
    const db = [...Array.from({ length: 27 }, (_, i) => mig(`PARAMETRO_${i}`)), mig('PARAMETRO')];
    expect(await setup(wtaHandler(db)).service.update(['PARAMETRO'])).toMatchObject({ success: true, updated: ['PARAMETRO'] });
  });

  it('não reenvia o que já está atualizado nem o que o WTA não deixa atualizar', async () => {
    const { service, calls } = setup(wtaHandler([mig('OK', { versaoAtual: '2.1.01.000' }), mig('TRAVADO', { updatable: false })]));
    expect((await service.update(['OK'])).message).toMatch(/já estavam atualizados/);
    expect((await service.update(['TRAVADO', 'SUMIU'])).failed.map((f) => f.nome)).toEqual(['TRAVADO', 'SUMIU']);
    expect(posts(calls)).toHaveLength(0);
  });

  it('200 sem mudar a versão instalada conta como falha', async () => {
    const { service } = setup((url) => (url.includes('/database/update') ? json(null) : json([mig('PCMOV')])));
    const res = await service.update(['PCMOV']);
    expect(res).toMatchObject({ success: false, updated: [] });
    expect(res.failed[0].error).toMatch(/versão instalada não mudou/);
  });

  it('uma falha não impede os demais', async () => {
    const ok = wtaHandler([mig('A1'), mig('B1')]);
    const { service } = setup((url, init) => (init.method === 'POST' && String(init.body).includes('A1') ? json({}, 500) : ok(url, init)));
    expect(await service.update(['A1', 'B1'])).toMatchObject({ success: false, updated: ['B1'], failed: [{ nome: 'A1', error: 'HTTP 500' }] });
  });

  describe('conexão que cai depois do pedido', () => {
    const drop = (code: string) => Object.assign(new TypeError('fetch failed'), { cause: { code } });
    /** O WTA termina depois de `searches` conferências */
    const slow = (code: string, searches: number) => {
      const db = [mig('PCMOV')];
      let left = Infinity;
      return setup((url, init) => {
        if (init.method === 'POST') {
          left = searches;
          throw drop(code);
        }
        if (left-- <= 0) db[0].versaoAtual = db[0].versao;
        return wtaHandler(db)(url, init);
      });
    };

    it('estouro da espera acompanha a versão até o WTA terminar, sem repetir o pedido', async () => {
      const { service, calls } = slow('UND_ERR_HEADERS_TIMEOUT', 3);
      expect(await service.update(['PCMOV'])).toMatchObject({ success: true, updated: ['PCMOV'], items: [{ versaoAtual: '2.1.01.000' }] });
      expect(posts(calls)).toHaveLength(1);
    });

    it('WTA fora do ar não diz que ainda pode estar atualizando', async () => {
      expect((await slow('ECONNREFUSED', 3).service.update(['PCMOV'])).failed[0].error).toMatch(/fora do ar/);
    });

    it('queda de verdade confere uma vez e avisa que ainda pode estar atualizando', async () => {
      expect(await slow('ECONNRESET', 0).service.update(['PCMOV'])).toMatchObject({ success: true });
      const { service, calls } = slow('ECONNRESET', 3);
      expect((await service.update(['PCMOV'])).failed[0].error).toMatch(/ainda pode estar atualizando/);
      expect(calls).toHaveLength(3);
    });
  });

  it('mostra o motivo que o WTA devolve ao recusar', async () => {
    const refused = { detailedMessage: 'Dependência não atendida', details: [{ code: 'PCEST', message: '9.0.01.000' }] };
    const { service } = setup((url) => (url.includes('/database/update') ? json(refused, 500) : json([mig('PCMOV')])));
    expect((await service.update(['PCMOV'])).failed[0].error).toBe('Dependência não atendida (PCEST 9.0.01.000) [HTTP 500]');
  });

  it('em 401 refaz o login uma vez e repete com o token novo', async () => {
    let first = true;
    const login = vi.fn(async () => 'NOVO');
    const { service, calls } = setup(() => {
      const status = first ? 401 : 200;
      first = false;
      return json([], status);
    }, { login });
    expect((await service.search('X')).success).toBe(true);
    expect(login).toHaveBeenCalledTimes(1);
    expect((calls[1].init.headers as Record<string, string>).Authorization).toBe('Bearer NOVO');
  });

  it('distingue recusa, resposta estranha e WTA fora do ar', async () => {
    expect((await setup(() => json({}, 500)).service.search('')).message).toMatch(/HTTP 500/);
    expect((await setup(() => json({ html: 1 })).service.search('')).message).toMatch(/formato inesperado/);
    const down = setup(() => {
      throw new Error('ECONNREFUSED');
    });
    expect((await down.service.search('')).message).toMatch(/WTA inacessível: ECONNREFUSED/);
  });

  it('recusa nomes inválidos e URL insegura sem chamar o WTA', async () => {
    const { service, calls } = setup(() => json([]));
    for (const bad of [[], [''], ['A B'], [1], ['x'.repeat(200)], 'PCMOV', undefined]) {
      expect((await service.update(bad as string[])).success).toBe(false);
    }
    expect(calls).toHaveLength(0);

    const unsafe = setup(() => json([]), { getWtaUrl: () => 'http://169.254.169.254/latest' });
    expect((await unsafe.service.search('')).message).toMatch(/inválida ou insegura/);
    expect(unsafe.calls).toHaveLength(0);
  });

  describe('checkRequirements', () => {
    const req = (alvo: string, versao: string, opcao = '0') => ({ alvo, opcao, versao, descricao: '' });

    it('pendente é só o que está abaixo da versão mínima, não da mais nova', async () => {
      const db = [
        mig('PCMOV', { versao: '9.0.23.000', versaoAtual: '8.0.11.000' }),
        mig('PARAMETRO', { versao: '9.0.174.000', versaoAtual: '9.0.147.000' }),
        mig('PKG_X', { versao: '9.0.01.000' })
      ];
      const { service, calls } = setup(wtaHandler(db));
      const res = await service.checkRequirements([req('PCINFTAB.PC', '23.00.10.501', '2752'), req('PCMOV', '9.0.14.000'), req('PARAMETRO', '9.0.135.000'), req('PKG_X', '9.0.01.000'), req('SUMIU', '1.0.00.000')]);
      expect(res).toMatchObject({ status: 'checked', okCount: 1 });
      expect(res.pending.map((p) => [p.requirement.alvo, p.migration?.versaoAtual])).toEqual([['PCMOV', '8.0.11.000'], ['PKG_X', '00.00.00.000'], ['SUMIU', undefined]]);
      expect(res.legacy.map((r) => r.opcao)).toEqual(['2752']);
      expect(posts(calls)).toHaveLength(0);
    });

    it('sem objetos do WTA não consulta; com o WTA fora do ar devolve erro na primeira', async () => {
      const none = setup(() => json([]));
      expect(await none.service.checkRequirements([req('PCINFTAB.PC', '1', '9')])).toMatchObject({ status: 'checked', pending: [] });
      expect(none.calls).toHaveLength(0);

      const down = setup(() => {
        throw new Error('ECONNREFUSED');
      });
      expect(await down.service.checkRequirements([req('A', '1'), req('B', '1')])).toMatchObject({ status: 'error', message: 'WTA inacessível: ECONNREFUSED.' });
      expect(down.calls).toHaveLength(1);
    });
  });
});
