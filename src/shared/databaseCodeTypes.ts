import type { DbObjectType } from './types';

/** Contratos da janela "Código do banco": busca no código dos objetos e objetos inválidos. */

export interface DbObjectRef {
  name: string;
  type: DbObjectType;
}

export interface DbCodeSearchRequest {
  text: string;
  /** `PCPED` não encontra `PCPEDC`. */
  wholeWord: boolean;
}

export interface DbCodeLine {
  line: number;
  text: string;
}

export interface DbCodeMatch extends DbObjectRef {
  lines: DbCodeLine[];
}

export interface DbCodeSearchResult {
  success: boolean;
  error?: string;
  objects: DbCodeMatch[];
  totalLines: number;
  /** A busca parou no limite de linhas: há mais do que está aqui. */
  truncated: boolean;
  /** Objetos com código ofuscado (WRAPPED), que não dá para ler nem procurar. */
  wrapped: number;
  executionTimeMs: number;
}

export interface DbCompileError {
  line: number;
  position: number;
  text: string;
}

export interface DbInvalidObject extends DbObjectRef {
  errors: DbCompileError[];
}

export interface DbInvalidObjectsResult {
  success: boolean;
  error?: string;
  /** Só o Oracle marca objeto como inválido. */
  supported: boolean;
  objects: DbInvalidObject[];
}

export interface DbRecompileResult {
  success: boolean;
  error?: string;
  /** A conexão é somente leitura: não adianta tentar os outros objetos. */
  blocked?: boolean;
  /** Estado do objeto depois de recompilar. */
  valid: boolean;
  errors: DbCompileError[];
}
