import { ConfigService } from './ConfigService';
import { KarafService } from './KarafService';
import { httpRequest } from '../utils/httpRequest';
import { encodeWtaPassword } from './authLockout/wtaPassword';
import { isSafeKarafCommand, isSafeUrl } from '../utils/security';
import {
  Routine801CatalogResponse,
  Routine801Feature,
  Routine801InstallRequest,
  Routine801InstallResult,
  getKarafSshPort
} from '../../shared/types';
import {
  buildKarafInstallCommands,
  normalizeRoutine801Catalog,
  findRepositoryForFeature,
  describeNonJsonCatalog,
  routine801VersionQuery
} from '../utils/routine801Utils';

export class Routine801Service {
  private configService: ConfigService;
  private karafService: KarafService;

  constructor(configService: ConfigService, karafService: KarafService) {
    this.configService = configService;
    this.karafService = karafService;
  }

  /**
   * Determina a URL base da ferramenta servidor.
   * Prioridade: URL passada explicitamente -> settings.routine801Url -> settings.wtaUrl -> http://localhost:8889
   */
  public getServerUrl(customUrl?: string): string {
    const settings = this.configService.getSettings();
    let url = (customUrl || settings.routine801Url || settings.wtaUrl || 'http://localhost:8889').trim();
    if (!url.startsWith('http://') && !url.startsWith('https://')) {
      url = `http://${url}`;
    }
    return url.replace(/\/+$/, '');
  }

  /**
   * Monta headers de autenticação para o WTA (suporta cookie suukie e Bearer token JWT).
   */
  public getAuthHeaders(): Record<string, string> {
    const settings = this.configService.getSettings();
    const headers: Record<string, string> = {
      Accept: 'application/json'
    };

    if (settings.wtaAuthToken) {
      const rawToken = settings.wtaAuthToken.trim().replace(/^suukie=/, '');
      headers['Cookie'] = `suukie=${rawToken}`;
      headers['Authorization'] = `Bearer ${rawToken}`;
    }

    return headers;
  }

  /**
   * Tenta renovar a autenticação no WTA caso o token tenha expirado ou a requisição retorne 401/403.
   */
  public async renewWtaAuth(baseUrl: string): Promise<string | null> {
    const settings = this.configService.getSettings();
    const login = settings.wtaLogin?.trim();
    const senha = settings.wtaPassword?.trim();

    this.lastAuthError = null;
    if (!login || !senha) {
      this.lastAuthError = 'sem usuário e senha do WTA nas Configurações';
      return null;
    }

    try {
      const loginUrl = `${baseUrl}/winthor/autenticacao/v1/login`;
      const res = await httpRequest(loginUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json'
        },
        // O WTA só aceita o MD5 da senha em hexadecimal maiúsculo; um hash colado vai como está
        body: JSON.stringify({ login, senha: encodeWtaPassword(senha) }),
        timeout: 5000
      });

      if (res.ok) {
        let token: string | null = null;
        try {
          const data = JSON.parse(await res.text());
          if (data && typeof data.accessToken === 'string') {
            token = data.accessToken;
          }
        } catch {
          // ignore
        }
        if (token) {
          this.configService.saveSettings({ wtaAuthToken: token });
          return token;
        }
        this.lastAuthError = `o login de ${login} não devolveu accessToken`;
      } else {
        let reason = res.statusText || 'recusado';
        try {
          const data = JSON.parse(await res.text());
          if (data && typeof data.mensagem === 'string') reason = data.mensagem;
        } catch {
          // corpo sem JSON: fica o status
        }
        this.lastAuthError = `login de ${login} recusado pelo WTA (HTTP ${res.status}): ${reason}`;
      }
    } catch (err: any) {
      this.lastAuthError = `login no WTA falhou: ${err?.message || err}`;
    }
    return null;
  }

  /** Por que o último login automático no WTA não deu token (nunca traz a senha). */
  private lastAuthError: string | null = null;

  /** Testa o login do WTA com o usuário das Configurações (sempre um login novo); nunca devolve a senha. */
  public async testWtaLogin(baseUrl: string): Promise<{ ok: boolean; user?: string; error?: string; needsCredentials?: boolean }> {
    const settings = this.configService.getSettings();
    const user = settings.wtaLogin?.trim();
    if (!user || !settings.wtaPassword?.trim()) return { ok: false, needsCredentials: true, error: 'sem usuário e senha do WTA nas Configurações' };
    if (!isSafeUrl(baseUrl)) return { ok: false, user, error: `URL do WTA inválida: ${baseUrl}` };
    const token = await this.renewWtaAuth(baseUrl);
    return token ? { ok: true, user } : { ok: false, user, error: this.lastAuthError ?? 'login recusado' };
  }

  /**
   * Checa se o serviço HTTP da ferramenta servidor está acessível na porta configurada.
   */
  public async checkServerHealth(
    customUrl?: string
  ): Promise<{ ok: boolean; status: number; message: string; url: string }> {
    const baseUrl = this.getServerUrl(customUrl);
    if (!isSafeUrl(baseUrl)) {
      return { ok: false, status: 0, message: 'URL do servidor inválida.', url: baseUrl };
    }

    const testUrl = `${baseUrl}/winthor/ferramenta/servidor/v1/instalacao`;
    try {
      // Sem token o WTA responde 200 com corpo vazio em vez de 401: entra antes de checar
      const hasLogin = !!this.configService.getSettings().wtaLogin?.trim();
      let renewed = false;
      if (!this.configService.getSettings().wtaAuthToken && hasLogin) renewed = !!(await this.renewWtaAuth(baseUrl));
      const get = () =>
        httpRequest(testUrl, {
          method: 'GET',
          headers: this.getAuthHeaders(),
          timeout: 5000
        });
      let res = await get();

      // Se retornou 401/403, tenta renovar token e tentar novamente
      if ((res.status === 401 || res.status === 403) && !renewed && (await this.renewWtaAuth(baseUrl))) {
        renewed = true;
        res = await get();
      }
      let body = res.ok ? await res.text() : '';
      // Token vencido também vira 200 sem corpo: renova uma vez e pede de novo
      if (res.ok && !body.trim() && !renewed && hasLogin && (await this.renewWtaAuth(baseUrl))) {
        renewed = true;
        res = await get();
        body = res.ok ? await res.text() : '';
      }

      if (res.ok) {
        if (!body.trim()) {
          return {
            ok: false,
            status: res.status,
            message: `O servidor em ${baseUrl} respondeu 200 sem corpo: o WTA faz isso quando a sessão não está autenticada. Confira o usuário e a senha do WTA nas Configurações${this.lastAuthError ? ` (${this.lastAuthError})` : ''}.`,
            url: baseUrl
          };
        }
        return {
          ok: true,
          status: res.status,
          message: 'Serviço da Rotina 801 online e respondendo.',
          url: baseUrl
        };
      }

      if (res.status === 401 || res.status === 403) {
        return {
          ok: false,
          status: res.status,
          message: `Servidor ativo em ${baseUrl}, mas recusou acesso (HTTP ${res.status}). Verifique o usuário e senha do WTA nas Configurações.`,
          url: baseUrl
        };
      }

      if (res.status === 404) {
        return {
          ok: false,
          status: res.status,
          message: `Servidor ativo em ${baseUrl}, mas endpoint da Rotina 801 não foi encontrado (HTTP 404). Verifique se o pacote ferramenta-servidor está ativo no Karaf.`,
          url: baseUrl
        };
      }

      return {
        ok: false,
        status: res.status,
        message: `Servidor retornou erro HTTP ${res.status}: ${res.statusText}`,
        url: baseUrl
      };
    } catch (err: any) {
      return {
        ok: false,
        status: 0,
        message: `Não foi possível conectar ao servidor em ${baseUrl} (${err?.message || 'Conexão recusada ou timeout'}).`,
        url: baseUrl
      };
    }
  }

  /** Consulta um catálogo do servidor da Rotina 801, renovando o login do WTA se a sessão expirou. */
  private async fetchCatalog(path: string, label: string, customUrl?: string, trace?: (line: string) => void): Promise<Routine801CatalogResponse> {
    const baseUrl = this.getServerUrl(customUrl);
    if (!isSafeUrl(baseUrl)) {
      throw new Error(`URL de servidor inválida: ${baseUrl}`);
    }

    const targetUrl = `${baseUrl}/winthor/ferramenta/servidor/v1/${path}`;
    const settings = this.configService.getSettings();
    // Só diz se há token e login; token e senha nunca vão para o registro
    trace?.(`Usuário WTA nas Configurações: ${settings.wtaLogin?.trim() ? 'configurado' : 'não configurado'}; token salvo: ${settings.wtaAuthToken ? 'sim' : 'não'}`);
    const request = async () => {
      trace?.(`GET ${targetUrl}`);
      const started = Date.now();
      const r = await httpRequest(targetUrl, { method: 'GET', headers: this.getAuthHeaders(), timeout: 15000 });
      trace?.(`HTTP ${r.status} ${r.statusText || ''} em ${Date.now() - started} ms; content-type: ${r.headers?.['content-type'] || '(nenhum)'}`);
      return r;
    };

    let renewTried = false;
    const login = async (why: string) => {
      renewTried = true;
      trace?.(`${why}; tentando login automático no WTA`);
      const renewed = await this.renewWtaAuth(baseUrl);
      trace?.(renewed ? 'Login automático: token novo recebido' : `Login automático falhou: ${this.lastAuthError || 'sem motivo'}`);
      return !!renewed;
    };

    // Sem token, o WTA 40 responde 200 com corpo vazio em vez de 401: entra antes de pedir
    if (!settings.wtaAuthToken && settings.wtaLogin?.trim()) await login('Sem token salvo');
    let res = await request();
    if ((res.status === 401 || res.status === 403) && !renewTried && (await login('Sessão recusada'))) {
      res = await request();
    }
    if (!res.ok) {
      const auth = (res.status === 401 || res.status === 403) && this.lastAuthError ? `; ${this.lastAuthError}` : '';
      throw new Error(`Falha ao obter lista de ${label} (HTTP ${res.status}): ${res.statusText || 'Erro no servidor'}${auth}`);
    }

    let body = await res.text();
    // Token vencido também pode vir como 200 vazio: renova uma vez e pede de novo
    if (!body.trim() && !renewTried && settings.wtaLogin?.trim() && (await login('Resposta vazia'))) {
      res = await request();
      body = res.ok ? await res.text() : '';
    }
    trace?.(`Corpo: ${body.length} caracteres; começo: ${body.trim().replace(/\s+/g, ' ').slice(0, 200) || '(vazio)'}`);
    let data: unknown;
    try {
      data = JSON.parse(body);
    } catch {
      const contentType = String(res.headers?.['content-type'] || '');
      throw new Error(`A resposta do servidor de ${label} não é um JSON válido. ${describeNonJsonCatalog(body, baseUrl, contentType)}`);
    }
    return normalizeRoutine801Catalog(data);
  }

  /** Obtém a lista de instalações disponíveis consultando o endpoint da Rotina 801. */
  public fetchInstallations(customUrl?: string): Promise<Routine801CatalogResponse> {
    return this.fetchCatalog('instalacao', 'instalações', customUrl);
  }

  /** Obtém a lista de atualizações disponíveis para os pacotes instalados. */
  public fetchUpdates(customUrl?: string, trace?: (line: string) => void, winthorVersion?: number): Promise<Routine801CatalogResponse> {
    // Sem a versão o catálogo vem vazio ou incompleto: usa a das Configurações quando quem chamou não passou
    const version = winthorVersion ?? (parseInt(this.configService.getSettings().ccwWinthorVersion ?? '', 10) || undefined);
    return this.fetchCatalog(`atualizacao${routine801VersionQuery(version)}`, 'atualizações', customUrl, trace);
  }

  /**
   * Instala ou atualiza as funcionalidades selecionadas.
   * Suporta execução via Karaf CLI (com logs em tempo real) ou via API REST da ferramenta.
   */
  public async installFeatures(
    request: Routine801InstallRequest,
    onChunk: (chunk: string) => void = () => {}
  ): Promise<Routine801InstallResult> {
    const {
      funcionalidades,
      repositorios = [],
      action = 'install',
      executeVia = 'karaf_cli',
      serverUrl,
      credentials,
      targetVersionOverride
    } = request;

    if (!funcionalidades || funcionalidades.length === 0) {
      return {
        success: false,
        output: 'Nenhuma funcionalidade selecionada.',
        installedCount: 0,
        failedCount: 0
      };
    }

    // Se o desenvolvedor definiu uma versão alvo específica (ex: forçar 1.38.0.0 ou 1.39.1.6)
    const effectiveFeatures: Routine801Feature[] = funcionalidades.map((f) => ({
      ...f,
      versao: targetVersionOverride && targetVersionOverride.trim() ? targetVersionOverride.trim() : f.versao
    }));

    // Validação de segurança dos nomes e versões antes de executar
    for (const f of effectiveFeatures) {
      if (!isSafeKarafCommand(f.nome) || (f.versao && !isSafeKarafCommand(f.versao))) {
        const err = `Identificador de feature potencialmente inseguro detectado: "${f.nome}". Execução abortada.`;
        onChunk(`[ERRO] ${err}\r\n`);
        return {
          success: false,
          output: err,
          installedCount: 0,
          failedCount: effectiveFeatures.length
        };
      }
    }

    // Modo 1: Execução via API REST da Ferramenta Servidor (WTA)
    if (executeVia === 'api') {
      const baseUrl = this.getServerUrl(serverUrl);
      if (action === 'repo_add_only') {
        // O endpoint da API só instala: enviar aqui instalaria o que a pessoa pediu apenas para registrar
        const err = 'A API do WTA não registra repositório sem instalar. Escolha Console Karaf para só registrar. Nada foi instalado.';
        onChunk(`[ERRO] ${err}\r\n`);
        return { success: false, output: err, installedCount: 0, failedCount: effectiveFeatures.length };
      }
      onChunk(`[API] Enviando solicitação de instalação de ${effectiveFeatures.length} pacote(s) para ${baseUrl}...\r\n`);

      try {
        const apiPath = `${baseUrl}/winthor/ferramenta/servidor/v1/sistema/instala-com-dependencias`;
        // Sem token o WTA responde 200 com corpo vazio e nada é instalado: entra antes de enviar
        const hasLogin = !!this.configService.getSettings().wtaLogin?.trim();
        let fresh = false; // login feito nesta instalação
        if (!this.configService.getSettings().wtaAuthToken && hasLogin) fresh = !!(await this.renewWtaAuth(baseUrl));
        const send = () =>
          httpRequest(apiPath, {
            method: 'PUT',
            headers: {
              'Content-Type': 'application/json',
              Accept: 'application/json',
              ...this.getAuthHeaders()
            },
            body: JSON.stringify(effectiveFeatures),
            timeout: 180000
          });
        let res = await send();
        let text = await res.text();
        // Token vencido: 401/403, ou 200 sem corpo. Renova uma vez e envia de novo
        const rejected = res.status === 401 || res.status === 403 || (res.ok && !text.trim());
        if (rejected && !fresh && hasLogin) {
          fresh = !!(await this.renewWtaAuth(baseUrl));
          if (fresh) {
            res = await send();
            text = await res.text();
          }
        }

        const hasToken = !!this.configService.getSettings().wtaAuthToken;
        if (res.ok && !text.trim() && (!hasToken || (hasLogin && !fresh))) {
          // 200 sem corpo e sem sessão válida: o WTA não executou nada
          const reason = this.lastAuthError ? ` (${this.lastAuthError})` : '';
          const err = `O WTA respondeu 200 sem corpo e o Hub não tem sessão válida no WTA${reason}: nada foi instalado. Confira o usuário e a senha do WTA em Configurações → Rotinas WinThor.`;
          onChunk(`[ERRO] ${err}\r\n`);
          return { success: false, output: err, installedCount: 0, failedCount: effectiveFeatures.length };
        }
        if (res.ok && !text.trim()) {
          onChunk('[API] O WTA respondeu 200 sem corpo: o Hub não consegue confirmar a instalação. Confira pelo catálogo.\r\n');
        }
        if (res.ok) {
          onChunk(`[API] Operação concluída com sucesso no servidor WTA!
${text}
`);
          return {
            success: true,
            output: text,
            installedCount: effectiveFeatures.length,
            failedCount: 0
          };
        } else {
          const err = `Falha na requisição à API (HTTP ${res.status}): ${text}`;
          onChunk(`[ERRO] ${err}\r\n`);
          return {
            success: false,
            output: err,
            installedCount: 0,
            failedCount: effectiveFeatures.length
          };
        }
      } catch (err: any) {
        const msg = `Erro de comunicação com a API da ferramenta servidor: ${err?.message || err}`;
        onChunk(`[ERRO] ${msg}\r\n`);
        return {
          success: false,
          output: msg,
          installedCount: 0,
          failedCount: effectiveFeatures.length
        };
      }
    }

    // Modo 2: Execução direta no Karaf CLI via KarafService (padrão)
    const isRunning = await this.karafService.isKarafRunning(credentials?.port);
    if (!isRunning) {
      const port = credentials?.port || getKarafSshPort(this.configService.getSettings());
      const err = `O contêiner Karaf/OSGi não está em execução (porta SSH ${port} fechada). Inicie o Karaf antes de executar ações no catálogo. Se o WTA roda em container (wta-<nome>), escolha a execução pela API, que não usa o SSH local.`;
      onChunk(`[ERRO] ${err}\r\n`);
      return {
        success: false,
        output: err,
        installedCount: 0,
        failedCount: effectiveFeatures.length
      };
    }

    let totalOutput = '';
    const details: Routine801InstallResult['details'] = [];
    let installedCount = 0;
    let failedCount = 0;

    const total = effectiveFeatures.length;
    const headerTitle =
      action === 'repo_add_only'
        ? `=== Registrando Repositórios Maven no Karaf (${total} item(ns)) ===`
        : `=== Iniciando Instalação do Catálogo Oficial (${total} item(ns)) ===`;
    onChunk(`\r\n${headerTitle}\r\n`);

    for (let i = 0; i < total; i++) {
      const feat = effectiveFeatures[i];
      const stepIdx = `[${i + 1}/${total}]`;
      onChunk(`\r\n${stepIdx} Preparando ${feat.nome} v${feat.versao} (${feat.tipoProjeto || 'SERVIÇO'})...\r\n`);

      // Tenta cruzar com os repositórios informados no catálogo para obter a URL canônica precisa
      let matchedRepo = null;
      if (repositorios && repositorios.length > 0) {
        matchedRepo = findRepositoryForFeature(feat, repositorios);
      }

      // Auto-infere o repositório Maven do WinThor se não retornado explicitamente
      const cmds = buildKarafInstallCommands(feat, matchedRepo, true);

      let stepSuccess = true;
      let stepError = '';

      // Ação Apenas Adicionar Repositório (feature:repo-add)
      if (action === 'repo_add_only') {
        if (!cmds.repoCommand) {
          stepSuccess = false;
          stepError = `Não foi possível determinar a URL Maven para o repositório de ${feat.nome}.`;
          onChunk(`${stepIdx} ✖ Falha ao registrar repositório: ${stepError}\r\n`);
          failedCount++;
        } else {
          onChunk(`${stepIdx} Registrando repositório Maven: ${cmds.repoCommand}\r\n`);
          const repoRes = await this.karafService.executeKarafCommand(
            cmds.repoCommand,
            (chunk) => {
              totalOutput += chunk;
              onChunk(chunk);
            },
            credentials,
            180000
          );

          if (repoRes.code === 0 || repoRes.stderr?.includes('already registered')) {
            onChunk(`${stepIdx} ✔ Sucesso: Repositório Maven registrado no Karaf.\r\n`);
            installedCount++;
          } else {
            stepSuccess = false;
            stepError = repoRes.stderr || repoRes.stdout || 'Erro ao registrar repositório';
            onChunk(`${stepIdx} ✖ Falha ao registrar repositório: ${stepError}\r\n`);
            failedCount++;
          }
        }

        details.push({
          featureName: feat.nome,
          version: feat.versao,
          success: stepSuccess,
          error: stepError || undefined
        });
        continue;
      }

      // Ação Padrão: Adicionar Repositório + Instalar Feature
      // 1. Adicionar repositório maven caso configurado ou auto-inferido (timeout 180s)
      if (cmds.repoCommand) {
        onChunk(`${stepIdx} Registrando repositório: ${cmds.repoCommand}\r\n`);
        const repoRes = await this.karafService.executeKarafCommand(
          cmds.repoCommand,
          (chunk) => {
            totalOutput += chunk;
            onChunk(chunk);
          },
          credentials,
          180000
        );

        if (repoRes.code !== 0 && !repoRes.stderr?.includes('already registered')) {
          onChunk(`${stepIdx} [AVISO] O registro do repositório retornou aviso: ${repoRes.stderr || repoRes.stdout}\r\n`);
        }
      }

      // 2. Instalar a feature (feature:install -r -u) (timeout 300s para download e resolução OSGi)
      onChunk(`${stepIdx} Executando: ${cmds.installCommand}\r\n`);
      const installRes = await this.karafService.executeKarafCommand(
        cmds.installCommand,
        (chunk) => {
          totalOutput += chunk;
          onChunk(chunk);
        },
        credentials,
        300000
      );

      if (installRes.code === 0) {
        onChunk(`${stepIdx} ✔ Sucesso: ${feat.nome} v${feat.versao} instalado no container OSGi.\r\n`);
        installedCount++;
      } else {
        stepSuccess = false;
        stepError = installRes.stderr || installRes.stdout || 'Erro ao executar feature:install';
        onChunk(`${stepIdx} ✖ Falha ao instalar ${feat.nome}: ${stepError}\r\n`);
        if (/No matching features for/i.test(stepError)) {
          onChunk(
            `\r\n💡 [DICA] O Karaf não encontrou a feature no repositório Maven. Verifique se o repositório Maven (Nexus TOTVS) está configurado em "etc/org.ops4j.pax.url.mvn.cfg" ou experimente executar pelo modo "API WTA" no cabeçalho do Catálogo.\r\n`
          );
        }
        failedCount++;
      }

      details.push({
        featureName: feat.nome,
        version: feat.versao,
        success: stepSuccess,
        error: stepError || undefined
      });
    }

    const summaryWord = action === 'repo_add_only' ? 'registrado(s)' : 'instalado(s)';
    onChunk(`\r\n=== Concluído: ${installedCount} ${summaryWord}, ${failedCount} com falha ===\r\n`);

    return {
      success: failedCount === 0,
      output: totalOutput,
      installedCount,
      failedCount,
      details
    };
  }
}
