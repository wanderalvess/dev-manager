import { describe, it, expect, vi, beforeEach } from 'vitest';
import { Routine801Service } from './Routine801Service';
import { ConfigService } from './ConfigService';
import { KarafService } from './KarafService';
import { httpRequest } from '../utils/httpRequest';

vi.mock('../utils/httpRequest', () => ({
  httpRequest: vi.fn()
}));

describe('Routine801Service', () => {
  let configService: ConfigService;
  let karafService: KarafService;
  let routine801Service: Routine801Service;

  beforeEach(() => {
    vi.clearAllMocks();

    configService = {
      getSettings: vi.fn().mockReturnValue({
        routine801Url: 'http://localhost:8889',
        wtaUrl: 'http://localhost:8889'
      }),
      saveSettings: vi.fn()
    } as unknown as ConfigService;

    karafService = {
      executeKarafCommand: vi.fn().mockResolvedValue({ code: 0, stdout: 'OK', stderr: '' }),
      isKarafRunning: vi.fn().mockResolvedValue(true)
    } as unknown as KarafService;

    routine801Service = new Routine801Service(configService, karafService);
  });

  describe('getServerUrl', () => {
    it('deve priorizar a URL informada explicitamente', () => {
      const url = routine801Service.getServerUrl('http://192.168.1.100:8889/');
      expect(url).toBe('http://192.168.1.100:8889');
    });

    it('deve usar routine801Url das configurações quando não fornecida', () => {
      vi.mocked(configService.getSettings).mockReturnValue({
        routine801Url: 'http://custom-host:9000'
      } as any);

      const url = routine801Service.getServerUrl();
      expect(url).toBe('http://custom-host:9000');
    });

    it('deve usar fallback para http://localhost:8889 se nada estiver configurado', () => {
      vi.mocked(configService.getSettings).mockReturnValue({} as any);

      const url = routine801Service.getServerUrl();
      expect(url).toBe('http://localhost:8889');
    });
  });

  describe('checkServerHealth', () => {
    it('deve retornar ok: true quando o servidor responde com status 200', async () => {
      vi.mocked(httpRequest).mockResolvedValueOnce({
        ok: true,
        status: 200,
        statusText: 'OK',
        text: async () => '{"status":"OK"}',
        buffer: async () => Buffer.from('')
      });

      const health = await routine801Service.checkServerHealth();
      expect(health.ok).toBe(true);
      expect(health.status).toBe(200);
    });

    it('deve retornar ok: false quando o servidor responde com erro de autenticação 401', async () => {
      vi.mocked(httpRequest).mockResolvedValueOnce({
        ok: false,
        status: 401,
        statusText: 'Unauthorized',
        text: async () => 'Unauthorized',
        buffer: async () => Buffer.from('')
      });

      const health = await routine801Service.checkServerHealth();
      expect(health.ok).toBe(false);
      expect(health.status).toBe(401);
      expect(health.message).toContain('401');
    });

    it('deve retornar ok: false com mensagem informativa quando houver falha de conexão', async () => {
      vi.mocked(httpRequest).mockRejectedValueOnce(new Error('ECONNREFUSED'));

      const health = await routine801Service.checkServerHealth();
      expect(health.ok).toBe(false);
      expect(health.message).toContain('ECONNREFUSED');
    });
  });

  describe('fetchInstallations', () => {
    it('deve consultar o endpoint /instalacao e normalizar os resultados', async () => {
      const fakeJson = JSON.stringify({
        repositorios: [
          {
            comando: 'INSTALL',
            repositorio: {
              groupId: 'br.com.pcsist.winthor.rotina',
              artifactId: 'winthor-fin-1531-features',
              version: '1.38.0.2'
            }
          }
        ],
        funcionalidades: [
          {
            nome: 'winthor-fin-1531',
            versao: '1.38.0.2',
            codigoRotina: 1531,
            codigoModulo: 15,
            tipoProjeto: 'ROTINA',
            descricao: '1531 - Conciliação',
            status: 'LIBERADO'
          }
        ]
      });

      vi.mocked(httpRequest).mockResolvedValueOnce({
        ok: true,
        status: 200,
        statusText: 'OK',
        text: async () => fakeJson,
        buffer: async () => Buffer.from(fakeJson)
      });

      const res = await routine801Service.fetchInstallations();
      expect(res.funcionalidades).toHaveLength(1);
      expect(res.funcionalidades[0].nome).toBe('winthor-fin-1531');
      expect(res.funcionalidades[0].featureMavenUrl).toContain('winthor-fin-1531-features');
    });
  });

  describe('installFeatures', () => {
    it('deve rejeitar lista vazia', async () => {
      const result = await routine801Service.installFeatures({ funcionalidades: [] });
      expect(result.success).toBe(false);
      expect(result.installedCount).toBe(0);
    });

    it('deve executar repo-add e feature:install no Karaf para cada feature', async () => {
      const logChunks: string[] = [];

      const result = await routine801Service.installFeatures(
        {
          funcionalidades: [
            {
              nome: 'winthor-fin-1531',
              versao: '1.38.0.2',
              codigoRotina: 1531,
              codigoModulo: 15,
              tipoProjeto: 'ROTINA',
              descricao: '1531',
              status: 'LIBERADO',
              featureMavenUrl: 'mvn:br.com.pcsist.winthor.rotina/winthor-fin-1531-features/1.38.0.2/xml/features'
            }
          ],
          executeVia: 'karaf_cli'
        },
        (chunk) => logChunks.push(chunk)
      );

      expect(karafService.executeKarafCommand).toHaveBeenCalledTimes(2);
      expect(karafService.executeKarafCommand).toHaveBeenNthCalledWith(
        1,
        expect.stringContaining('feature:repo-add'),
        expect.any(Function),
        undefined,
        180000
      );
      expect(karafService.executeKarafCommand).toHaveBeenNthCalledWith(
        2,
        expect.stringContaining('feature:install'),
        expect.any(Function),
        undefined,
        300000
      );
      expect(result.success).toBe(true);
      expect(result.installedCount).toBe(1);
      expect(result.failedCount).toBe(0);
      expect(logChunks.some((l) => l.includes('Sucesso'))).toBe(true);
    });

    it('deve auto-inferir repositório Maven e executar feature:repo-add quando featureMavenUrl for omitida', async () => {
      const logChunks: string[] = [];

      const result = await routine801Service.installFeatures(
        {
          funcionalidades: [
            {
              nome: 'winthor-atualizacao-dados',
              versao: '1.39.1.6',
              codigoRotina: 0,
              codigoModulo: 0,
              tipoProjeto: 'SERVICO',
              descricao: 'Atualização de Dados',
              status: 'LIBERADO'
            }
          ],
          executeVia: 'karaf_cli'
        },
        (chunk) => logChunks.push(chunk)
      );

      expect(karafService.executeKarafCommand).toHaveBeenCalledTimes(2);
      expect(karafService.executeKarafCommand).toHaveBeenNthCalledWith(
        1,
        'feature:repo-add mvn:br.com.pcsist.winthor.servico/winthor-atualizacao-dados-features/1.39.1.6/xml/features',
        expect.any(Function),
        undefined,
        180000
      );
      expect(karafService.executeKarafCommand).toHaveBeenNthCalledWith(
        2,
        'feature:install -r -u winthor-atualizacao-dados/1.39.1.6',
        expect.any(Function),
        undefined,
        300000
      );
      expect(result.success).toBe(true);
      expect(result.installedCount).toBe(1);
    });

    it('deve suportar action: repo_add_only executando apenas feature:repo-add sem instalar', async () => {
      const logChunks: string[] = [];

      const result = await routine801Service.installFeatures(
        {
          funcionalidades: [
            {
              nome: 'winthor-ferramenta-servidor',
              versao: '1.37.0.1',
              codigoRotina: 0,
              codigoModulo: 0,
              tipoProjeto: 'SERVICO',
              descricao: 'Ferramenta Servidor',
              status: 'LIBERADO'
            }
          ],
          action: 'repo_add_only',
          executeVia: 'karaf_cli'
        },
        (chunk) => logChunks.push(chunk)
      );

      // Deve executar apenas o repo-add
      expect(karafService.executeKarafCommand).toHaveBeenCalledTimes(1);
      expect(karafService.executeKarafCommand).toHaveBeenCalledWith(
        'feature:repo-add mvn:br.com.pcsist.winthor.servico/winthor-ferramenta-servidor-features/1.37.0.1/xml/features',
        expect.any(Function),
        undefined,
        180000
      );
      expect(result.success).toBe(true);
      expect(result.installedCount).toBe(1);
      expect(logChunks.some((l) => l.includes('Registrando Repositórios Maven'))).toBe(true);
    });

    it('deve aplicar targetVersionOverride para forçar versão específica', async () => {
      const result = await routine801Service.installFeatures({
        funcionalidades: [
          {
            nome: 'winthor-atualizacao-dados',
            versao: '1.39.1.6',
            codigoRotina: 0,
            codigoModulo: 0,
            tipoProjeto: 'SERVICO',
            descricao: 'Atualização',
            status: 'LIBERADO'
          }
        ],
        targetVersionOverride: '1.38.0.0',
        executeVia: 'karaf_cli'
      });

      expect(karafService.executeKarafCommand).toHaveBeenCalledWith(
        'feature:repo-add mvn:br.com.pcsist.winthor.servico/winthor-atualizacao-dados-features/1.38.0.0/xml/features',
        expect.any(Function),
        undefined,
        180000
      );
      expect(karafService.executeKarafCommand).toHaveBeenCalledWith(
        'feature:install -r -u winthor-atualizacao-dados/1.38.0.0',
        expect.any(Function),
        undefined,
        300000
      );
      expect(result.details?.[0].version).toBe('1.38.0.0');
    });
  });

  describe('auth and tokens', () => {
    it('deve incluir Cookie e Authorization quando wtaAuthToken estiver configurado', () => {
      vi.mocked(configService.getSettings).mockReturnValue({
        wtaAuthToken: 'token123'
      } as any);

      const headers = routine801Service.getAuthHeaders();
      expect(headers['Cookie']).toBe('suukie=token123');
      expect(headers['Authorization']).toBe('Bearer token123');
    });

    it('deve renovar token via login quando credenciais estiverem preenchidas', async () => {
      vi.mocked(configService.getSettings).mockReturnValue({
        wtaLogin: 'PCADMIN',
        wtaPassword: '1'
      } as any);

      vi.mocked(httpRequest).mockResolvedValueOnce({
        ok: true,
        status: 200,
        statusText: 'OK',
        text: async () => JSON.stringify({ accessToken: 'newToken999' }),
        buffer: async () => Buffer.from('')
      });

      const token = await routine801Service.renewWtaAuth('http://localhost:8889');
      expect(token).toBe('newToken999');
      expect(configService.saveSettings).toHaveBeenCalledWith({ wtaAuthToken: 'newToken999' });
      // O WTA só aceita o MD5 maiúsculo da senha
      const body = JSON.parse(String(vi.mocked(httpRequest).mock.calls.at(-1)?.[1]?.body));
      expect(body).toEqual({ login: 'PCADMIN', senha: 'C4CA4238A0B923820DCC509A6F75849B' });
    });

    it('testWtaLogin: sem usuário pede credenciais; recusado traz o motivo, nunca a senha', async () => {
      vi.mocked(configService.getSettings).mockReturnValue({} as any);
      expect(await routine801Service.testWtaLogin('http://localhost:8087')).toMatchObject({ ok: false, needsCredentials: true });

      vi.mocked(configService.getSettings).mockReturnValue({ wtaLogin: 'PCADMIN', wtaPassword: 'segredo' } as any);
      vi.mocked(httpRequest).mockResolvedValueOnce({
        ok: false,
        status: 401,
        statusText: 'Unauthorized',
        text: async () => JSON.stringify({ mensagem: 'Credenciais inválidas' }),
        buffer: async () => Buffer.from('')
      });
      const res = await routine801Service.testWtaLogin('http://localhost:8087');
      expect(res).toMatchObject({ ok: false, user: 'PCADMIN' });
      expect(res.error).toContain('Credenciais inválidas');
      expect(JSON.stringify(res)).not.toContain('segredo');
    });

    const ok = (body: string) => ({ ok: true, status: 200, statusText: 'OK', headers: {}, text: async () => body, buffer: async () => Buffer.from('') }) as any;
    const catalogo = JSON.stringify({ repositorios: [], funcionalidades: [{ nome: 'winthor-core-servico', versao: '1.40.4.2' }] });

    it('sem token salvo entra no WTA antes de pedir o catálogo (o WTA 40 responde 200 vazio sem login)', async () => {
      vi.mocked(configService.getSettings).mockReturnValue({ wtaLogin: 'PCADMIN', wtaPassword: '1' } as any);
      vi.mocked(httpRequest).mockResolvedValueOnce(ok(JSON.stringify({ accessToken: 'novo' }))).mockResolvedValueOnce(ok(catalogo));
      const log: string[] = [];
      const cat = await routine801Service.fetchUpdates('http://localhost:8087', (l) => log.push(l), 40);
      expect(cat.funcionalidades).toHaveLength(1);
      const urls = vi.mocked(httpRequest).mock.calls.slice(-2).map((c) => c[0]);
      expect(urls).toEqual(['http://localhost:8087/winthor/autenticacao/v1/login', 'http://localhost:8087/winthor/ferramenta/servidor/v1/atualizacao?versaoWinthor=40.00&versaoWinthorMinima=37.00']);
      expect(log.join('\n')).toContain('Sem token salvo; tentando login automático no WTA');
    });

    it('com token vencido que volta 200 vazio, renova uma vez e pede de novo', async () => {
      vi.mocked(configService.getSettings).mockReturnValue({ wtaLogin: 'PCADMIN', wtaPassword: '1', wtaAuthToken: 'velho' } as any);
      vi.mocked(httpRequest).mockResolvedValueOnce(ok('')).mockResolvedValueOnce(ok(JSON.stringify({ accessToken: 'novo' }))).mockResolvedValueOnce(ok(catalogo));
      const cat = await routine801Service.fetchUpdates('http://localhost:8087', undefined, 40);
      expect(cat.funcionalidades[0].versao).toBe('1.40.4.2');
    });

    it('catálogo recusado traz o motivo do login que falhou, sem a senha', async () => {
      vi.mocked(configService.getSettings).mockReturnValue({ wtaLogin: 'PCADMIN', wtaPassword: 'segredo', wtaAuthToken: 'velho' } as any);
      const resp = (status: number, body: string) => ({ ok: false, status, statusText: 'Forbidden', text: async () => body, buffer: async () => Buffer.from('') });
      vi.mocked(httpRequest)
        .mockResolvedValueOnce(resp(403, ''))
        .mockResolvedValueOnce(resp(401, JSON.stringify({ mensagem: 'Credenciais inválidas para o Usuário informado' })));

      const err = (await routine801Service.fetchUpdates('http://localhost:8038').catch((e) => e)) as Error;
      expect(err.message).toContain('HTTP 403');
      expect(err.message).toContain('login de PCADMIN recusado pelo WTA (HTTP 401): Credenciais inválidas');
      expect(err.message).not.toContain('segredo');
    });

    it('registro do catálogo mostra status, content-type e o começo do corpo, nunca senha ou token', async () => {
      vi.mocked(configService.getSettings).mockReturnValue({ wtaLogin: 'PCADMIN', wtaPassword: 'segredo', wtaAuthToken: 'tok-secreto' } as any);
      vi.mocked(httpRequest).mockResolvedValueOnce({
        ok: true,
        status: 200,
        statusText: 'OK',
        headers: { 'content-type': 'text/html' },
        text: async () => '<html><title>WinThor</title></html>',
        buffer: async () => Buffer.from('')
      } as any);
      const log: string[] = [];
      await routine801Service.fetchUpdates('http://localhost:8086', (l) => log.push(l), 40).catch(() => undefined);
      const text = log.join('\n');
      expect(text).toContain('Usuário WTA nas Configurações: configurado; token salvo: sim');
      expect(text).toContain('GET http://localhost:8086/winthor/ferramenta/servidor/v1/atualizacao?versaoWinthor=40.00&versaoWinthorMinima=37.00');
      expect(text).toContain('HTTP 200 OK');
      expect(text).toContain('content-type: text/html');
      expect(text).toContain('<html><title>WinThor</title></html>');
      expect(text).not.toMatch(/segredo|tok-secreto/);
    });
  });

  describe('sessão no WTA (login antes, sem sucesso falso)', () => {
    const res = (status: number, body: string) =>
      ({ ok: status >= 200 && status < 300, status, statusText: '', text: async () => body, buffer: async () => Buffer.from(''), headers: {} }) as never;
    const feature = {
      nome: 'winthor-fin-1531',
      versao: '1.38.0.2',
      codigoRotina: 1531,
      codigoModulo: 15,
      tipoProjeto: 'ROTINA',
      descricao: '1531',
      status: 'LIBERADO',
      featureMavenUrl: 'mvn:br.com.pcsist.winthor.rotina/winthor-fin-1531-features/1.38.0.2/xml/features'
    };
    let settings: Record<string, unknown>;
    let service: Routine801Service;

    beforeEach(() => {
      settings = { routine801Url: 'http://localhost:8039', wtaUrl: 'http://localhost:8039' };
      const config = {
        getSettings: vi.fn(() => settings),
        saveSettings: vi.fn((patch: Record<string, unknown>) => Object.assign(settings, patch))
      } as unknown as ConfigService;
      service = new Routine801Service(config, karafService);
    });

    it('o catálogo de atualizações usa a versão do WinThor das Configurações', async () => {
      settings.wtaAuthToken = 'T';
      settings.ccwWinthorVersion = '40.00';
      vi.mocked(httpRequest).mockResolvedValueOnce(res(200, '[]'));
      await service.fetchUpdates();
      expect(vi.mocked(httpRequest).mock.calls[0][0]).toContain('atualizacao?versaoWinthor=40.00&versaoWinthorMinima=37.00');
    });

    it('sem versão nas Configurações, não inventa uma', async () => {
      settings.wtaAuthToken = 'T';
      vi.mocked(httpRequest).mockResolvedValueOnce(res(200, '[]'));
      await service.fetchUpdates();
      expect(vi.mocked(httpRequest).mock.calls[0][0]).toMatch(/atualizacao$/);
    });

    it('a checagem do servidor trata 200 sem corpo e sem sessão como falha', async () => {
      vi.mocked(httpRequest).mockResolvedValueOnce(res(200, ''));
      const health = await service.checkServerHealth();
      expect(health.ok).toBe(false);
      expect(health.message).toContain('200 sem corpo');
    });

    it('a checagem do servidor entra antes quando há usuário e não há token', async () => {
      settings.wtaLogin = 'PCADMIN';
      settings.wtaPassword = 'abc';
      vi.mocked(httpRequest)
        .mockResolvedValueOnce(res(200, '{"accessToken":"TOK"}'))
        .mockResolvedValueOnce(res(200, '[{"nome":"x"}]'));
      const health = await service.checkServerHealth();
      expect(String(vi.mocked(httpRequest).mock.calls[0][0])).toContain('/autenticacao/v1/login');
      expect(health.ok).toBe(true);
    });

    it('a instalação pela API entra antes, com a senha em MD5 maiúsculo', async () => {
      settings.wtaLogin = 'PCADMIN';
      settings.wtaPassword = 'abc';
      vi.mocked(httpRequest)
        .mockResolvedValueOnce(res(200, '{"accessToken":"TOK"}'))
        .mockResolvedValueOnce(res(200, '{"ok":true}'));
      const result = await service.installFeatures({ funcionalidades: [feature] as never, executeVia: 'api' });
      const login = vi.mocked(httpRequest).mock.calls[0];
      expect(String(login[0])).toContain('/autenticacao/v1/login');
      expect(JSON.parse(String((login[1] as { body: string }).body)).senha).toBe('900150983CD24FB0D6963F7D28E17F72');
      expect(result.success).toBe(true);
    });

    it('registrar repositório pela API é recusado sem chamar o WTA: o endpoint só instala', async () => {
      const result = await service.installFeatures({ funcionalidades: [feature] as never, action: 'repo_add_only', executeVia: 'api' });
      expect(result).toMatchObject({ success: false, installedCount: 0 });
      expect(vi.mocked(httpRequest)).not.toHaveBeenCalled();
    });

    it('a instalação pela API não declara sucesso quando o WTA responde 200 sem corpo e não há sessão', async () => {
      vi.mocked(httpRequest).mockResolvedValueOnce(res(200, ''));
      const result = await service.installFeatures({ funcionalidades: [feature] as never, executeVia: 'api' });
      expect(result.success).toBe(false);
      expect(result.installedCount).toBe(0);
      expect(result.output).toContain('nada foi instalado');
    });

    it('a instalação pela API trata 200 sem corpo com token vencido: renova e envia de novo', async () => {
      settings.wtaAuthToken = 'VELHO';
      settings.wtaLogin = 'PCADMIN';
      settings.wtaPassword = 'abc';
      vi.mocked(httpRequest)
        .mockResolvedValueOnce(res(200, ''))
        .mockResolvedValueOnce(res(200, '{"accessToken":"NOVO"}'))
        .mockResolvedValueOnce(res(200, '{"ok":true}'));
      const result = await service.installFeatures({ funcionalidades: [feature] as never, executeVia: 'api' });
      expect(result.success).toBe(true);
      expect(vi.mocked(httpRequest)).toHaveBeenCalledTimes(3);
    });

    it('a instalação pela API falha quando o token venceu e o login é recusado', async () => {
      settings.wtaAuthToken = 'VELHO';
      settings.wtaLogin = 'PCADMIN';
      settings.wtaPassword = 'errada';
      vi.mocked(httpRequest).mockResolvedValueOnce(res(200, '')).mockResolvedValueOnce(res(401, '{"mensagem":"inválido"}'));
      const result = await service.installFeatures({ funcionalidades: [feature] as never, executeVia: 'api' });
      expect(result.success).toBe(false);
      expect(result.output).toContain('nada foi instalado');
    });

    it('com token e sem usuário configurado, 200 sem corpo é sucesso com o aviso de que não dá para confirmar', async () => {
      settings.wtaAuthToken = 'TOK';
      vi.mocked(httpRequest).mockResolvedValueOnce(res(200, ''));
      const chunks: string[] = [];
      const result = await service.installFeatures({ funcionalidades: [feature] as never, executeVia: 'api' }, (c) => chunks.push(c));
      expect(result.success).toBe(true);
      expect(chunks.join('')).toContain('não consegue confirmar');
    });

    it('a checagem do servidor renova um token vencido (200 sem corpo) antes de julgar', async () => {
      settings.wtaAuthToken = 'VELHO';
      settings.wtaLogin = 'PCADMIN';
      settings.wtaPassword = 'abc';
      vi.mocked(httpRequest)
        .mockResolvedValueOnce(res(200, ''))
        .mockResolvedValueOnce(res(200, '{"accessToken":"NOVO"}'))
        .mockResolvedValueOnce(res(200, '[{"nome":"x"}]'));
      const health = await service.checkServerHealth();
      expect(health.ok).toBe(true);
      expect(vi.mocked(httpRequest)).toHaveBeenCalledTimes(3);
    });

    it('a instalação pela API renova a sessão e repete uma vez quando recebe 401', async () => {
      settings.wtaAuthToken = 'VELHO';
      settings.wtaLogin = 'PCADMIN';
      settings.wtaPassword = 'abc';
      vi.mocked(httpRequest)
        .mockResolvedValueOnce(res(401, 'Unauthorized'))
        .mockResolvedValueOnce(res(200, '{"accessToken":"NOVO"}'))
        .mockResolvedValueOnce(res(200, '{"ok":true}'));
      const result = await service.installFeatures({ funcionalidades: [feature] as never, executeVia: 'api' });
      expect(result.success).toBe(true);
      expect(vi.mocked(httpRequest)).toHaveBeenCalledTimes(3);
    });
  });
});
