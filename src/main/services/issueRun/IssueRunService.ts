import type { IssueRun, IssueRunCreateInput, IssueRunListItem, IssueRunPatch } from '../../../shared/issueRun';
import type { EvidenceService } from '../EvidenceService';
import type { IssueRunStore } from './IssueRunStore';

export interface IssueRunDeps {
  store: IssueRunStore;
  evidence: EvidenceService;
}

const notImplemented = (what: string): never => {
  throw new Error(`Ainda não implementado: ${what}.`);
};

/**
 * Estado do fluxo "Testar pela issue": cria o fluxo a partir da issue, guarda versão, ciclo e casos, e cria uma
 * evidência por caso ao iniciar a execução. O envio ao Zephyr e ao Jira é do IssueRunPublishService.
 */
export class IssueRunService {
  constructor(private readonly deps: IssueRunDeps) {}

  list(): IssueRunListItem[] {
    return this.deps.store.list();
  }

  get(id: string): IssueRun {
    return this.deps.store.get(id);
  }

  delete(id: string): void {
    this.deps.store.delete(id);
  }

  /** Lê a issue no Jira e cria o fluxo na etapa Issue. */
  async create(_input: IssueRunCreateInput): Promise<IssueRun> {
    return notImplemented('criar o fluxo');
  }

  /** Muda etapa, responsável, ciclo ou versão. */
  update(_id: string, _patch: IssueRunPatch): IssueRun {
    return notImplemented('atualizar o fluxo');
  }

  /** Busca no Zephyr os casos vinculados à issue e junta aos que já estão no fluxo, sem desmarcar nem apagar nada. */
  async loadCases(_id: string): Promise<IssueRun> {
    return notImplemented('carregar os casos');
  }

  /** Acrescenta casos informados à mão (chave do caso), buscando o nome no Zephyr. */
  async addCases(_id: string, _caseKeys: readonly string[]): Promise<IssueRun> {
    return notImplemented('acrescentar casos');
  }

  /** Define quais casos serão executados. */
  selectCases(_id: string, _caseKeys: readonly string[]): IssueRun {
    return notImplemented('marcar os casos');
  }

  /** Cria uma evidência por caso marcado que ainda não tem e passa o fluxo para a etapa Execução. */
  async start(_id: string): Promise<IssueRun> {
    return notImplemented('iniciar a execução');
  }

  /** Recalcula, de cada evidência, a contagem de passos e de prints. */
  refresh(_id: string): IssueRun {
    return notImplemented('atualizar o andamento');
  }
}
