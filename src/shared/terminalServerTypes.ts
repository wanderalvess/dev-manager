// Servidores de Terminal Server (RDP) organizados em grupos, com login salvo, abertos com um clique.

import type { TerminalServerOptions } from './rdpOptions';

export type { TerminalServerOptions } from './rdpOptions';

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
  /** Recursos locais, teclado e autenticação; ausente = tudo no padrão. */
  options?: TerminalServerOptions;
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

/** Estado de uma sessão RDP embutida em aba. `starting` = auxiliar subindo; `disconnected` mantém a aba para reconectar. */
export type RdpSessionStatus = 'starting' | 'connecting' | 'connected' | 'disconnected';

/** Sessão RDP aberta numa aba do Hub (uma por servidor). */
export interface RdpSession {
  /** Igual ao id do servidor. */
  id: string;
  name: string;
  status: RdpSessionStatus;
  /** Motivo da última desconexão, já em português. */
  reason?: string;
  /** Código de desconexão do Windows (1 = você desconectou, 2 = o servidor encerrou a sessão...). */
  reasonCode?: number;
  /** Verdadeiro quando a sessão acabou por escolha (desconectar, logoff), e não por erro. */
  endedNormally?: boolean;
  /** Conexão rápida: aberta sem cadastro; some ao fechar a aba, a menos que seja salva. */
  quick?: boolean;
}

/** Dados de uma conexão rápida (sem cadastro). `host` aceita "servidor:porta" e `username`, "DOMÍNIO\usuário". */
export interface RdpQuickConnectInput {
  host: string;
  username?: string;
  password?: string;
}

export interface TerminalServerImportResult extends TerminalServerActionResult {
  /** Campos lidos do arquivo, para conferir e salvar. */
  server?: Partial<TerminalServer>;
  canceled?: boolean;
}

/** Retângulo da área da aba em pixels físicos, a partir do canto da área útil da janela do Hub. */
export interface RdpBounds {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface RdpSessionResult extends TerminalServerActionResult {
  session?: RdpSession;
}
