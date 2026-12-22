import React from 'react';
import { Settings } from 'lucide-react';

/** A falha se resolve em Configurações › Integrações & Tokens? */
const isTokenSettingsError = (message: string | null | undefined): boolean => /Configurações\s*[›>]\s*(?:Integrações & )?Tokens/i.test(message ?? '');

/** Leva da mensagem de erro direto ao cadastro de tokens; some quando o erro é de outra coisa. */
export const OpenTokensButton: React.FC<{ message: string | null | undefined; onOpen?: () => void }> = ({ message, onOpen }) =>
  onOpen && isTokenSettingsError(message) ? (
    <button
      type="button"
      onClick={onOpen}
      className="mt-2 h-8 px-3 border border-border rounded-[10px] bg-card hover:bg-muted text-xs font-medium text-foreground inline-flex items-center gap-1.5 cursor-pointer"
    >
      <Settings className="w-3.5 h-3.5" aria-hidden /> Abrir Integrações & Tokens
    </button>
  ) : null;
