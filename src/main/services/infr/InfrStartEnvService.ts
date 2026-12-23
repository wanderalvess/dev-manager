import { isValidIdentifier } from '../../utils/security';
import { execWsl } from '../../utils/wslExec';
import { httpRequest } from '../../utils/httpRequest';
import { commandFailureDetail } from '../../../shared/infrNewVersionScripts';
import { isValidEnvName, type InfrEnvironmentsResult } from '../../../shared/infrWinthorVersion';
import { describeEnvironment } from '../../../shared/infrActiveEnv';
import {
  ORACLE_READY_TIMEOUT_S,
  POLL_S,
  WSH_GIVE_UP_S,
  WSH_STABLE_S,
  WTA_API_TIMEOUT_S,
  WTA_READY_TIMEOUT_S,
  formatWait,
  oracleReadiness,
  startPlan,
  wshDecision,
  wshStability,
  WTA_LOGIN_PROBE_BODY,
  wtaApiState,
  type StartEnvResult,
  type StartProgress,
  type WshSample,
  type WtaLogin
} from '../../../shared/infrEnvStart';
import {
  DEADLOCK_FIRST_PROBE_S,
  DEADLOCK_MAX_RESTARTS,
  DEADLOCK_PROBE_EVERY_S,
  deadlockProbeScript,
  describeDeadlock,
  parseDeadlock,
  type WtaDeadlock
} from '../../../shared/infrDeadlock';
import { describeCapture } from '../../../shared/infrStartCapture';
import { evaluateStartPreflight, startPreflightScript } from '../../../shared/infrStartPreflight';
import type { CaptureSession } from './InfrStartCapture';
import type { StartCaptureInfo } from '../../../shared/infrStartCapture';

export type { StartEnvResult, StartProgress };

export interface StartEnvDeps {
  listEnvironments: (distro?: string) => Promise<InfrEnvironmentsResult>;
  /** Roda um script bash na distro (com limite de tempo) e devolve o stdout */
  run: (distro: string, script: string, timeoutMs: number) => Promise<string>;
  httpStatus: (url: string, method: 'GET' | 'POST') => Promise<number | undefined>;
  login: (url: string) => Promise<WtaLogin>;
  sleep: (ms: number) => Promise<void>;
  now: () => number;
  /** Abre a gravação do log da subida (distro, ambiente); sem ela a subida não grava nada */
  capture?: (distro: string, env: string) => CaptureSession | undefined;
}

interface Inspect {
  exists: boolean;
  state?: string;
  health?: string;
  restarts: number;
}

const INSPECT_FORMAT = "'{{.State.Status}}|{{if .State.Health}}{{.State.Health.Status}}{{end}}|{{.RestartCount}}'";

/**
 * Sobe um ambiente na ordem certa e espera cada parte ficar pronta: o banco saudável, o WTA com a API do WinThor
 * respondendo e o login entrando, e só então o WSH (que reinicia em loop sem a configuração inicial do WTA).
 * Cada espera tem limite, e o que não subiu volta em `notes` com o motivo.
 */
export class InfrStartEnvService {
  constructor(private readonly d: StartEnvDeps) {}

  /** As dependências de verdade: wsl.exe com o docker da distro, HTTP direto e o login do WTA. */
  public static withDefaults(
    listEnvironments: StartEnvDeps['listEnvironments'],
    login: (url: string) => Promise<WtaLogin>,
    capture?: StartEnvDeps['capture']
  ): InfrStartEnvService {
    return new InfrStartEnvService({
      listEnvironments,
      login,
      capture,
      run: async (distro, script, timeoutMs) => {
        const { stdout } = await execWsl(['-d', distro, '--', 'bash', '-c', script], { timeout: timeoutMs });
        return stdout;
      },
      httpStatus: async (url, method) => {
        try {
          // POST com credencial inválida: GET/OPTIONS na rota de login dão 405 com o WTA pela metade
          return (await httpRequest(url, method === 'POST' ? { method, headers: { 'Content-Type': 'application/json' }, body: WTA_LOGIN_PROBE_BODY, timeout: 5000 } : { method, headers: {}, timeout: 5000 })).status;
        } catch {
          return undefined;
        }
      },
      sleep: (ms) => new Promise((r) => setTimeout(r, ms)),
      now: () => Date.now()
    });
  }

  private async inspect(distro: string, name: string): Promise<Inspect> {
    const out = (await this.d.run(distro, `timeout 10 docker inspect -f ${INSPECT_FORMAT} ${name} 2>/dev/null || echo MISSING`, 20000)).trim();
    if (!out || out === 'MISSING') return { exists: false, restarts: 0 };
    const [state, health, restarts] = out.split('|');
    return { exists: true, state, health, restarts: Number(restarts) || 0 };
  }

  /** Porta do host publicada para a 8080 do WTA (`docker port` devolve 0.0.0.0:8039). */
  private async publishedPort(distro: string, name: string): Promise<number | undefined> {
    try {
      const out = await this.d.run(distro, `timeout 10 docker port ${name} 8080 2>/dev/null | head -1`, 20000);
      return Number(/:(\d{2,5})\s*$/m.exec(out)?.[1]) || undefined;
    } catch {
      return undefined;
    }
  }

  private async logTail(distro: string, name: string): Promise<string> {
    try {
      return (await this.d.run(distro, `timeout 10 docker logs --tail 6 ${name} 2>&1`, 20000)).trim().split(/\r?\n/).slice(-6).join('\n');
    } catch {
      return '';
    }
  }

  public async start(req: { distro?: string; name: string }, onProgress: (p: StartProgress) => void = () => {}): Promise<StartEnvResult> {
    const holder: { session?: CaptureSession; capture?: StartCaptureInfo } = {};
    let result: StartEnvResult;
    try {
      result = await this.startPlanned(req, onProgress, holder);
    } finally {
      // O arquivo fecha em qualquer saída, com sucesso, falha ou exceção
      if (holder.session) holder.capture = await holder.session.finish();
    }
    if (!holder.capture) return result;
    // Na falha o caminho vai junto da mensagem: é onde está o início do log, que o docker logs já pode ter perdido
    return { ...result, capture: holder.capture, ...(result.success ? {} : { error: [result.error, describeCapture(holder.capture)].filter(Boolean).join('\n') }) };
  }

  private async startPlanned(
    req: { distro?: string; name: string },
    onProgress: (p: StartProgress) => void,
    holder: { session?: CaptureSession }
  ): Promise<StartEnvResult> {
    const fail = (error: string, failed?: string, started: string[] = [], notes: string[] = []): StartEnvResult => ({ success: false, error, failed, started, notes });
    if (!isValidEnvName(req.name)) return fail('Nome de ambiente inválido.');
    if (req.distro && !isValidIdentifier(req.distro)) return fail('Distro WSL inválida.');

    const listed = await this.d.listEnvironments(req.distro);
    if (!listed.success) return fail(listed.error ?? 'Não foi possível listar os ambientes da distro.');
    const distro = listed.distro ?? req.distro;
    const found = listed.environments.find((e) => e.name === req.name.trim());
    if (!distro || !found) return fail(`O ambiente ${req.name} não existe na distro (precisa de um container wta-${req.name}).`);

    const info = describeEnvironment(found);
    const plan = startPlan(info);
    holder.session = this.d.capture?.(distro, req.name.trim());
    const started: string[] = [];
    const notes: string[] = [];
    let wtaUrl = info.wtaUrl;
    let apiUp = false;

    for (let i = 0; i < plan.length; i++) {
      const { role, name } = plan[i];
      const step = (message: string, waitingSeconds?: number) => onProgress({ currentName: name, index: i + 1, total: plan.length, message, waitingSeconds });

      try {
        if (role === 'wsh') {
          const decision = wshDecision(apiUp, apiUp && wtaUrl ? await this.d.login(wtaUrl) : undefined);
          if (decision.note) notes.push(decision.note);
          if (!decision.start) continue;
        }

        step('Conferindo o container');
        const before = await this.inspect(distro, name);
        if (before.state !== 'running') {
          if (role === 'wta') {
            // Antes de ligar o WTA: variáveis do banco vazias fariam o entrypoint sair com código 1
            step('Conferindo as variáveis do banco do WTA');
            const problem = await this.preflight(distro, name, plan.find((p) => p.role === 'oracle')?.name, notes);
            if (problem) return fail(problem, name, started, notes);
          }
          holder.session?.watch(name);
          step('Iniciando o container');
          // Com o disco ocupado, ligar o container do WTA já levou quase 2 min
          await this.d.run(distro, `timeout 240 docker start ${name}`, 250000);
          started.push(name);
        }

        if (role === 'oracle') {
          const err = await this.waitOracle(distro, name, step);
          if (err) return fail(err, name, started, notes);
        } else if (role === 'wta') {
          const wta = await this.waitWta(distro, name, wtaUrl, step);
          if (wta.error) return fail(wta.error, name, started, notes);
          wtaUrl = wta.url ?? wtaUrl;
          apiUp = wta.apiUp;
          if (wta.note) notes.push(wta.note);
        } else {
          const err = await this.waitWsh(distro, name, step, notes);
          if (err) return fail(err, name, started, notes);
        }
      } catch (err: any) {
        return fail(`Falha ao subir ${name}: ${commandFailureDetail(err)}`, name, started, notes);
      }
    }
    return { success: true, started, notes };
  }

  /**
   * Pré-checagem do WTA que vai ser ligado. Só variável obrigatória vazia bloqueia; o resto vira aviso. Qualquer falha na
   * leitura (docker, imagem sem getent ou lsnrctl) deixa a subida seguir: a checagem nunca impede um ambiente sadio.
   */
  private async preflight(distro: string, wta: string, oracle: string | undefined, notes: string[]): Promise<string | undefined> {
    if (!oracle) return undefined;
    let out = '';
    try {
      const b64 = Buffer.from(startPreflightScript(wta, oracle)).toString('base64');
      // O wsl.exe expande o `$` antes do bash: o roteiro vai em base64
      out = await this.d.run(distro, `echo ${b64} | base64 -d | bash`, 60000);
    } catch {
      return undefined;
    }
    const items = evaluateStartPreflight(out);
    const block = items.find((i) => i.status === 'block');
    if (block) return `${block.title}: ${block.detail}`;
    for (const w of items.filter((i) => i.status === 'warn')) notes.push(`${w.title}: ${w.detail}`);
    return undefined;
  }

  private async waitOracle(distro: string, name: string, step: (m: string, w?: number) => void): Promise<string | undefined> {
    const begin = this.d.now();
    for (;;) {
      const s = await this.inspect(distro, name);
      const verdict = oracleReadiness(s.state, s.health);
      const elapsed = Math.floor((this.d.now() - begin) / 1000);
      if (verdict === 'ready') return undefined;
      if (verdict === 'failed') return `O banco ${name} parou (${s.state}). Fim do log:\n${await this.logTail(distro, name)}`;
      if (elapsed >= ORACLE_READY_TIMEOUT_S) return `O banco ${name} não ficou pronto em ${formatWait(ORACLE_READY_TIMEOUT_S)} (healthcheck: ${s.health || 'sem resposta'}). Veja o log: docker logs ${name}`;
      step(`Esperando o banco ficar pronto (healthcheck ${s.health || 'aguardando'}, ${formatWait(elapsed)})`);
      await this.d.sleep(POLL_S * 1000);
    }
  }

  /** Impasse entre threads do WTA; sem conseguir ler, a espera segue como se não houvesse. */
  private async deadlock(distro: string, name: string): Promise<WtaDeadlock | undefined> {
    try {
      // O wsl.exe expande o `$` antes do bash: o roteiro vai em base64
      const b64 = Buffer.from(deadlockProbeScript(name)).toString('base64');
      return parseDeadlock(await this.d.run(distro, `echo ${b64} | base64 -d | bash`, 60000));
    } catch {
      return undefined;
    }
  }

  private async waitWta(
    distro: string,
    name: string,
    knownUrl: string | undefined,
    step: (m: string, w?: number) => void
  ): Promise<{ apiUp: boolean; url?: string; error?: string; note?: string }> {
    let begin = this.d.now();
    let url = knownUrl;
    let lastRoot: number | undefined;
    let restarts = 0;
    /** Segundos desde `begin` em que as threads do WTA serão consultadas; começa quando a raiz responde */
    let nextProbe: number | undefined;
    /** Fim da espera: enquanto a raiz não responde é um; na primeira resposta o login ganha prazo próprio */
    let deadline = WTA_READY_TIMEOUT_S;
    for (;;) {
      const elapsed = Math.floor((this.d.now() - begin) / 1000);
      // A porta publicada vale mais que a da configuração: o container pode ter sido recriado
      const mapped = await this.publishedPort(distro, name);
      if (mapped) url = `http://localhost:${mapped}`;
      if (url) {
        lastRoot = await this.d.httpStatus(`${url}/`, 'GET');
        const api = await this.d.httpStatus(`${url}/winthor/autenticacao/v1/login`, 'POST');
        const state = wtaApiState(lastRoot, api);
        if (state === 'up') return { apiUp: true, url, ...(restarts ? { note: `O WTA ${name} travou na subida e o Hub o reiniciou ${restarts === 1 ? '1 vez' : `${restarts} vezes`} até o login responder.` } : {}) };
        step(state === 'booting' ? `O Karaf responde; esperando a API do WinThor subir (${formatWait(elapsed)})` : `Esperando o WTA responder (${formatWait(elapsed)})`);
        if (state === 'booting') {
          if (nextProbe === undefined) {
            nextProbe = elapsed + DEADLOCK_FIRST_PROBE_S;
            deadline = elapsed + WTA_API_TIMEOUT_S;
          }
          // No fim do prazo consulta sempre: é a última chance de separar "travou" de "ainda carregando"
          if (elapsed >= nextProbe || elapsed >= deadline) {
            nextProbe = elapsed + DEADLOCK_PROBE_EVERY_S;
            const locked = await this.deadlock(distro, name);
            if (locked && restarts >= DEADLOCK_MAX_RESTARTS)
              return { apiUp: false, url, note: `${describeDeadlock(locked)} O Hub já reiniciou o ${name} ${restarts} vezes e ele travou de novo. Tente outra vez mais tarde, com a máquina menos ocupada.` };
            if (locked) {
              restarts++;
              step(`O WTA travou na subida; reiniciando (${restarts} de ${DEADLOCK_MAX_RESTARTS})`);
              // O docker restart às vezes para o container e desiste de ligar; o start que segue não faz nada se ele já está no ar
              await this.d.run(distro, `timeout 240 docker restart -t 30 ${name} || timeout 240 docker start ${name}`, 500000);
              begin = this.d.now();
              nextProbe = undefined;
              deadline = WTA_READY_TIMEOUT_S;
              lastRoot = undefined;
              continue;
            }
          }
        }
      } else {
        step(`Esperando a porta do WTA ser publicada (${formatWait(elapsed)})`);
      }
      const s = await this.inspect(distro, name);
      if (s.state === 'exited' || s.state === 'dead') return { apiUp: false, error: `O WTA ${name} parou (${s.state}). Fim do log:\n${await this.logTail(distro, name)}` };
      if (elapsed >= deadline) {
        if (lastRoot !== undefined && lastRoot < 500) {
          return { apiUp: false, url, note: `O WTA ${name} responde, mas a API do WinThor não subiu em ${formatWait(WTA_API_TIMEOUT_S)} depois disso: o Karaf ainda carrega as features ou falta a configuração inicial em ${url}/instalador.` };
        }
        return { apiUp: false, url, error: `O WTA ${name} não respondeu em ${formatWait(deadline)}. Veja o log: docker logs ${name}` };
      }
      await this.d.sleep(POLL_S * 1000);
    }
  }

  private async waitWsh(distro: string, name: string, step: (m: string, w?: number) => void, notes: string[]): Promise<string | undefined> {
    const begin = this.d.now();
    const samples: WshSample[] = [];
    for (;;) {
      const s = await this.inspect(distro, name);
      samples.push({ state: s.state ?? 'unknown', restarts: s.restarts });
      const elapsed = Math.floor((this.d.now() - begin) / 1000);
      if (wshStability(samples) === 'restarting') {
        const tail = await this.logTail(distro, name);
        const versao = /Vers[aã]o exigida/i.test(tail) ? ' Alguma feature do WTA está abaixo da versão mínima que o jar do WSH exige.' : '';
        return `O WSH ${name} está reiniciando.${versao} Fim do log:\n${tail}`;
      }
      if (elapsed >= WSH_STABLE_S && wshStability(samples) === 'stable') return undefined;
      if (elapsed >= WSH_GIVE_UP_S) {
        notes.push(`Não deu para confirmar que o WSH ${name} ficou estável.`);
        return undefined;
      }
      step(`Conferindo se o WSH fica no ar sem reiniciar (${formatWait(elapsed)} de ${formatWait(WSH_STABLE_S)})`);
      await this.d.sleep(POLL_S * 1000);
    }
  }
}
