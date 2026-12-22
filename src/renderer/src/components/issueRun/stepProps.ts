import type { IssueRun } from '../../../../shared/issueRun';

/**
 * Contrato das etapas do fluxo "Testar pela issue". A página (IssueRunPage) guarda o fluxo e a etapa atual; cada etapa
 * recebe o fluxo, chama a API (`window.electronAPI.issueRun*`) e devolve o fluxo atualizado por `onRunChange`.
 * `onBack` e `onNext` mudam a etapa e já gravam no fluxo; ficam ausentes onde não fazem sentido (voltar na primeira).
 */
export interface IssueRunStepProps {
  run: IssueRun;
  onRunChange: (run: IssueRun) => void;
  onBack?: () => void;
  onNext?: () => void;
  /** Abre Configurações › Azure (ciclos de cada branch). */
  onOpenAzureSettings?: () => void;
  /** Abre Configurações › Integrações & Tokens. */
  onOpenTokenSettings?: () => void;
  /** Abre Documentação › Escrever › A partir de uma issue com a issue do fluxo. */
  onGenerateTdnDoc?: (issueKey: string) => void;
  /** Muda quando as Configurações são salvas: as etapas Versão e Casos refazem a busca. */
  settingsVersion?: number;
}
