/** Conferência dos acessos que o fluxo "Testar pela issue" usa, feita já na etapa Issue. */
export type IssueRunAccessId = 'jira' | 'zephyr' | 'azure';

/** `missing` = não cadastrado; `fail` = cadastrado, mas o servidor não aceitou ou não respondeu. */
export type IssueRunAccessStatus = 'ok' | 'fail' | 'missing';

export interface IssueRunAccessCheck {
  id: IssueRunAccessId;
  status: IssueRunAccessStatus;
  message: string;
}
