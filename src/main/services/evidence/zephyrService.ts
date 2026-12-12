import { getSharedCredential } from '../../../shared/integrationCredentials';
import { buildZephyrExecutionBody } from '../../../shared/evidenceZephyrResult';
import { htmlToPlainText, zephyrDcStepsToCaseSteps, CYCLE_CASES_MAX, type ZephyrCaseImport, type ZephyrCycleImport, type ZephyrDcTestStep } from '../../../shared/evidenceCaseSteps';
import type { EvidenceSessionStore } from './sessionStore';
import type { EvidenceServiceDeps } from './dependencies';

export class EvidenceZephyrService {
  constructor(private readonly sessions: EvidenceSessionStore, private readonly deps: EvidenceServiceDeps) {}

  async fetchZephyrCaseSteps(caseKey: string): Promise<ZephyrCaseImport> {
    const key = caseKey.trim().toUpperCase();
    if (!/^[A-Z][A-Z0-9_]*-T\d+$/.test(key)) throw new Error('Chave de caso inválida. Use o formato PROJETO-T123.');
    const res = await this.get(`/testcase/${encodeURIComponent(key)}`);
    if (res.status === 401) throw new Error('O Zephyr recusou o token (HTTP 401). Atualize o token em Configurações > Tokens.');
    if (res.status === 403) throw new Error(`Sem permissão para ler o caso ${key} no Zephyr (HTTP 403).`);
    if (res.status === 404) throw new Error(`Caso ${key} não encontrado no Zephyr.`);
    if (!res.ok) throw new Error(`O Zephyr respondeu HTTP ${res.status} ao buscar ${key}.`);
    const body = (await res.json()) as { name?: unknown; objective?: unknown; precondition?: unknown; testScript?: { steps?: ZephyrDcTestStep[] } };
    const steps = zephyrDcStepsToCaseSteps(Array.isArray(body.testScript?.steps) ? body.testScript.steps : []);
    if (steps.length === 0) throw new Error(`O caso ${key} não tem passos cadastrados no Zephyr.`);
    const plain = (v: unknown) => (typeof v === 'string' ? htmlToPlainText(v).slice(0, 4000) || undefined : undefined);
    return { key, name: typeof body.name === 'string' ? body.name : key, objective: plain(body.objective), precondition: plain(body.precondition), steps };
  }

  /** Lê o ciclo (test run) e devolve as chaves dos casos, na ordem do ciclo e sem repetir. */
  async fetchZephyrCycle(cycleKey: string): Promise<ZephyrCycleImport> {
    const key = cycleKey.trim().toUpperCase();
    if (!/^[A-Z][A-Z0-9_]*-C\d+$/.test(key)) throw new Error('Chave de ciclo inválida. Use o formato PROJETO-C123.');
    const res = await this.get(`/testrun/${encodeURIComponent(key)}`);
    if (res.status === 401) throw new Error('O Zephyr recusou o token (HTTP 401). Atualize o token em Configurações > Tokens.');
    if (res.status === 403) throw new Error(`Sem permissão para ler o ciclo ${key} no Zephyr (HTTP 403).`);
    if (res.status === 404) throw new Error(`Ciclo ${key} não encontrado no Zephyr.`);
    if (!res.ok) throw new Error(`O Zephyr respondeu HTTP ${res.status} ao buscar ${key}.`);
    const body = (await res.json()) as { name?: unknown; items?: { testCaseKey?: unknown }[] };
    const caseKeys: string[] = [];
    for (const item of Array.isArray(body.items) ? body.items : []) {
      const k = typeof item?.testCaseKey === 'string' ? item.testCaseKey.trim().toUpperCase() : '';
      if (/^[A-Z][A-Z0-9_]*-T\d+$/.test(k) && !caseKeys.includes(k)) caseKeys.push(k);
    }
    if (caseKeys.length === 0) throw new Error(`O ciclo ${key} não tem casos de teste.`);
    if (caseKeys.length > CYCLE_CASES_MAX) throw new Error(`O ciclo ${key} tem ${caseKeys.length} casos; o limite por importação é ${CYCLE_CASES_MAX}.`);
    return { key, name: typeof body.name === 'string' && body.name.trim() ? body.name.trim() : key, caseKeys };
  }

  /** GET na API do Zephyr com a credencial compartilhada. */
  private get(path: string): Promise<Response> {
    const cred = getSharedCredential(this.deps.getSettings(), 'zephyr');
    if (!cred) throw new Error('Zephyr não configurado. Preencha a URL e o token em Configurações > Tokens.');
    const base = cred.baseUrl.trim().replace(/\/+$/, '');
    const origin = new URL(base).origin;
    return this.deps.fetchImpl(`${base}${path}`, {
      headers: {
        Accept: 'application/json',
        Authorization: `Bearer ${cred.token.trim()}`,
        // O Jira da TOTVS fica atrás de Cloudflare (bloqueia User-Agent de script) e exige Origin/Referer da própria instância.
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36',
        Origin: origin,
        Referer: `${origin}/`
      }
    });
  }

  async publishZephyrExecution(id: string, input: { cycleKey: string; caseKey: string; confirmed: boolean }): Promise<{ status: string; cycleKey: string; caseKey: string }> {
    if (input.confirmed !== true) throw new Error('Publicação não autorizada pelo QA.');
    const session = this.sessions.get(id);
    if (session.kind !== 'qa') throw new Error('Só evidências de teste (QA) são publicadas no Zephyr.');
    const cycleKey = input.cycleKey.trim().toUpperCase();
    const caseKey = input.caseKey.trim().toUpperCase();
    if (!/^[A-Z][A-Z0-9_]*-C\d+$/.test(cycleKey)) throw new Error('Chave de ciclo inválida. Use o formato PROJETO-C123.');
    if (!/^[A-Z][A-Z0-9_]*-T\d+$/.test(caseKey)) throw new Error('Chave de caso inválida. Use o formato PROJETO-T123.');
    const body = buildZephyrExecutionBody(session.steps);
    const cred = getSharedCredential(this.deps.getSettings(), 'zephyr');
    if (!cred) throw new Error('Zephyr não configurado. Preencha a URL e o token em Configurações > Tokens.');
    const base = cred.baseUrl.trim().replace(/\/+$/, '');
    const origin = new URL(base).origin;
    const res = await this.deps.fetchImpl(`${base}/testrun/${encodeURIComponent(cycleKey)}/testcase/${encodeURIComponent(caseKey)}/testresult`, {
      method: 'POST',
      headers: {
        Accept: 'application/json',
        'Content-Type': 'application/json',
        Authorization: `Bearer ${cred.token.trim()}`,
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36',
        Origin: origin,
        Referer: `${origin}/`
      },
      body: JSON.stringify(body)
    });
    if (res.status === 401) throw new Error('O Zephyr recusou o token (HTTP 401). Atualize o token em Configurações > Tokens.');
    if (res.status === 403) throw new Error(`Sem permissão para registrar resultado em ${cycleKey} (HTTP 403).`);
    if (res.status === 404) throw new Error(`Ciclo ${cycleKey} ou caso ${caseKey} não encontrado, ou o caso não está no ciclo (HTTP 404).`);
    if (res.status === 400 || res.status === 422) throw new Error(`O Zephyr recusou o resultado (HTTP ${res.status}). Confira o status e o ciclo.`);
    if (!res.ok) throw new Error(`O Zephyr respondeu HTTP ${res.status} ao publicar o resultado.`);
    return { status: body.status, cycleKey, caseKey };
  }
}
