import type { IssueRun, IssueRunSendInput, IssueRunSendPreview } from '../../../shared/issueRun';
import type { IssueRunDeps } from './IssueRunService';

const notImplemented = (what: string): never => {
  throw new Error(`Ainda não implementado: ${what}.`);
};

/**
 * Envio único do fluxo: um resultado por caso no Zephyr (com os prints) e um comentário só na issue do Jira, com o
 * resumo de todos os casos. Cada destino é independente: falhar num não desfaz o outro e dá para reenviar só o que falhou.
 */
export class IssueRunPublishService {
  constructor(private readonly deps: IssueRunDeps) {}

  /** O que vai ser enviado, sem enviar nada. */
  preview(_id: string): IssueRunSendPreview {
    return notImplemented('a prévia do envio');
  }

  /** Envia aos destinos pedidos e devolve o fluxo com o resultado de cada um gravado. */
  async send(_id: string, _input: IssueRunSendInput): Promise<IssueRun> {
    return notImplemented('o envio');
  }
}
