// Servidores de Terminal Server (RDP) organizados em grupos, com login salvo, abertos com um clique.

export interface TerminalServerGroup {
  id: string;
  name: string;
}

export interface TerminalServer {
  id: string;
  /** Nome que aparece na lista (ex.: "QA 38 - Aplicação"). */
  name: string;
  /** Nome DNS ou IP do servidor. */
  host: string;
  /** Porta do RDP; ausente = 3389. */
  port?: number;
  /** Usuário (sem o domínio). */
  username?: string;
  /** Domínio ou nome da máquina do usuário. */
  domain?: string;
  /** Senha salva. Criptografada em repouso; vem vazia nas respostas (use `hasPassword`). */
  password?: string;
  /** Indica que há senha salva (a senha em si nunca volta para a tela). */
  hasPassword?: boolean;
  /** Grupo da lista; ausente = "Sem grupo". */
  groupId?: string;
  notes?: string;
}

export interface TerminalServersState {
  groups: TerminalServerGroup[];
  servers: TerminalServer[];
}

export interface TerminalServerActionResult {
  success: boolean;
  message?: string;
  error?: string;
}

export interface TerminalServerSaveResult extends TerminalServerActionResult {
  state?: TerminalServersState;
  server?: TerminalServer;
}
