import React from 'react';
import { ExternalLink, KeyRound } from 'lucide-react';
import { jiraTokenPageUrl } from '../../../../../shared/zephyrAccess';
import type { SharedCredential } from '../../../../../shared/types';

interface SharedCredentialCardProps {
  id: string;
  title: string;
  hint: string;
  urlPlaceholder: string;
  tokenHelp: React.ReactNode;
  /** Mostra o atalho para a página do Jira (Server/Data Center) em que se cria o token. */
  jiraTokenLink?: boolean;
  /** O serviço funciona sem token próprio (ex.: usa o do Jira). */
  optionalToken?: boolean;
  value: SharedCredential | undefined;
  onChange: (next: SharedCredential) => void;
}

const inputClass = 'w-full bg-card border border-border rounded-xl px-3 py-2 text-foreground font-mono text-xs focus:outline-hidden focus:border-primary';

/** Cartão de um serviço com URL, e-mail (Cloud) e token. Token em branco mantém o já salvo. */
export const SharedCredentialCard: React.FC<SharedCredentialCardProps> = ({ id, title, hint, urlPlaceholder, tokenHelp, jiraTokenLink, optionalToken, value, onChange }) => {
  const cred: SharedCredential = value ?? { baseUrl: '', token: '' };
  const patch = (p: Partial<SharedCredential>) => onChange({ ...cred, ...p });
  const tokenPage = jiraTokenLink ? jiraTokenPageUrl(cred.baseUrl) : null;
  return (
    <div className="cockpit-panel rounded-xl p-5 space-y-3 border border-border" id={id}>
      <div className="flex items-center justify-between pb-1 border-b border-border/60">
        <div>
          <h3 className="text-sm font-semibold text-foreground flex items-center gap-2">
            <KeyRound className="w-4 h-4 text-primary" /> {title}
          </h3>
          <p className="text-2xs text-muted-foreground mt-0.5">{hint}</p>
        </div>
        {cred.hasToken && !cred.token && (
          <span className="text-2xs bg-success/10 text-success px-2 py-0.5 rounded font-mono font-bold">token salvo</span>
        )}
        {!cred.hasToken && !cred.token && !optionalToken && cred.baseUrl.trim() !== '' && (
          <span className="text-2xs bg-warning/10 text-warning px-2 py-0.5 rounded font-bold">falta o token</span>
        )}
      </div>
      <div className="space-y-3 text-xs">
        <label className="block space-y-1">
          <span className="font-bold text-foreground">URL base</span>
          <input type="text" value={cred.baseUrl} onChange={(e) => patch({ baseUrl: e.target.value })} className={inputClass} placeholder={urlPlaceholder} />
        </label>
        <label className="block space-y-1">
          <span className="font-bold text-foreground">E-mail (só Cloud)</span>
          <input type="text" value={cred.email ?? ''} onChange={(e) => patch({ email: e.target.value })} className={inputClass} placeholder="seu.email@empresa.com.br — vazio para Server/Data Center" />
        </label>
        <label className="block space-y-1">
          <span className="font-bold text-foreground">Token</span>
          <input
            type="password"
            autoComplete="off"
            value={cred.token}
            onChange={(e) => patch({ token: e.target.value })}
            className={inputClass}
            placeholder={cred.hasToken ? 'Deixe em branco para manter o token atual' : 'Cole o token'}
          />
          <span className="block text-muted-foreground">{tokenHelp}</span>
          {cred.hasToken && <span className="block text-muted-foreground">Ao trocar o servidor da URL, cole o token de novo: por segurança, o atual é apagado ao salvar.</span>}
        </label>
        {tokenPage && (
          <button type="button" onClick={() => void window.electronAPI.openExternal(tokenPage)} className="inline-flex items-center gap-1.5 font-semibold text-primary hover:underline cursor-pointer">
            <ExternalLink className="w-3.5 h-3.5" aria-hidden /> Criar token no Jira
          </button>
        )}
      </div>
    </div>
  );
};
