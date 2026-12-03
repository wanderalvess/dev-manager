import React from 'react';
import { KeyRound } from 'lucide-react';
import type { SharedCredential } from '../../../../../shared/types';

interface SharedCredentialCardProps {
  id: string;
  title: string;
  hint: string;
  urlPlaceholder: string;
  tokenHelp: string;
  value: SharedCredential | undefined;
  onChange: (next: SharedCredential) => void;
}

const inputClass = 'w-full bg-card border border-border rounded-xl px-3 py-2 text-foreground font-mono text-xs focus:outline-hidden focus:border-primary';

/** Cartão de um serviço com URL, e-mail (Cloud) e token. Token em branco mantém o já salvo. */
export const SharedCredentialCard: React.FC<SharedCredentialCardProps> = ({ id, title, hint, urlPlaceholder, tokenHelp, value, onChange }) => {
  const cred: SharedCredential = value ?? { baseUrl: '', token: '' };
  const patch = (p: Partial<SharedCredential>) => onChange({ ...cred, ...p });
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
          <span className="text-muted-foreground">{tokenHelp}</span>
        </label>
      </div>
    </div>
  );
};
