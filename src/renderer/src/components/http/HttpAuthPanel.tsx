import React from 'react';
import { KeyRound, ShieldCheck, AlertTriangle } from 'lucide-react';
import { HttpAuthConfig, HttpAuthType } from '../../../../shared/types';

interface HttpAuthPanelProps {
  auth: HttpAuthConfig;
  onChange: (auth: HttpAuthConfig) => void;
  /** Valor atual da variável TOKEN do ambiente em uso. */
  activeToken?: string;
  /** Abre as variáveis do ambiente já na TOKEN. */
  onOpenTokenVariable?: () => void;
}

const AUTH_OPTIONS: Array<{ value: HttpAuthType; label: string }> = [
  { value: 'inherit', label: 'Token do ambiente (variável TOKEN)' },
  { value: 'bearer', label: 'Bearer Token' },
  { value: 'basic', label: 'Basic Auth (usuário e senha)' },
  { value: 'none', label: 'Sem autenticação' }
];

const FIELD =
  'w-full h-9 px-3 bg-background border border-input rounded-lg font-mono text-[13px] text-foreground placeholder:text-muted-foreground/60 focus:outline-none focus:ring-2 focus:ring-ring';

const Field: React.FC<{ label: string; hint?: string; children: React.ReactNode }> = ({ label, hint, children }) => (
  <label className="block">
    <span className="block text-xs font-medium text-muted-foreground mb-1">{label}</span>
    {children}
    {hint && <span className="block mt-1 text-xs text-muted-foreground">{hint}</span>}
  </label>
);

export const HttpAuthPanel: React.FC<HttpAuthPanelProps> = ({ auth, onChange, activeToken, onOpenTokenVariable }) => {
  // Requisições salvas podem ter 'winthor-auth', que faz o mesmo que 'inherit': as duas aparecem como uma opção só.
  const type = !auth?.type || auth.type === 'winthor-auth' ? 'inherit' : auth.type;
  const usesEnvToken = type === 'inherit';

  return (
    <div className="p-4 space-y-4 max-w-xl overflow-y-auto h-full">
      <Field label="Tipo de autenticação">
        <select
          value={type}
          onChange={(e) => onChange({ ...auth, type: e.target.value as HttpAuthType })}
          className="w-full h-9 px-2.5 bg-background border border-input rounded-lg text-[13px] text-foreground focus:outline-none focus:ring-2 focus:ring-ring"
        >
          {AUTH_OPTIONS.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>
      </Field>

      {usesEnvToken && (
        <div
          className={`p-3 rounded-lg border text-[13px] space-y-2 ${
            activeToken ? 'bg-success/5 border-success/30' : 'bg-warning/5 border-warning/30'
          }`}
        >
          <div className={`flex items-center gap-2 font-medium ${activeToken ? 'text-success' : 'text-warning'}`}>
            {activeToken ? <ShieldCheck className="w-4 h-4" /> : <AlertTriangle className="w-4 h-4" />}
            <span>{activeToken ? 'Token pronto no ambiente' : 'O ambiente ainda não tem token'}</span>
          </div>
          <p className="text-xs text-muted-foreground leading-relaxed">
            {activeToken ? (
              <>
                Vai no header <code className="font-mono text-foreground">Authorization: Bearer {activeToken.substring(0, 12)}…</code>
              </>
            ) : (
              <>Sem <code className="font-mono text-foreground">TOKEN</code> a requisição sai sem autenticação e a API deve responder 401.</>
            )}
          </p>
          {onOpenTokenVariable && (
            <button
              type="button"
              onClick={onOpenTokenVariable}
              className="inline-flex items-center gap-1.5 px-3 h-8 bg-card border border-border rounded-lg text-[13px] font-medium text-foreground hover:bg-muted transition-colors"
            >
              <KeyRound className="w-3.5 h-3.5 text-primary" />
              <span>{activeToken ? 'Ver ou renovar o token' : 'Obter token'}</span>
            </button>
          )}
        </div>
      )}

      {type === 'bearer' && (
        <Field label="Token" hint="Cole o token ou use uma variável. Em branco, usa a TOKEN do ambiente.">
          <input
            type="text"
            value={auth.token || ''}
            onChange={(e) => onChange({ ...auth, token: e.target.value })}
            placeholder="eyJhbGciOi… ou {{TOKEN}}"
            spellCheck={false}
            className={FIELD}
          />
        </Field>
      )}

      {type === 'basic' && (
        <div className="space-y-3">
          <Field label="Usuário">
            <input
              type="text"
              value={auth.username || ''}
              onChange={(e) => onChange({ ...auth, username: e.target.value })}
              placeholder="admin ou {{LOGIN}}"
              spellCheck={false}
              className={FIELD}
            />
          </Field>
          <Field label="Senha">
            <input
              type="password"
              value={auth.password || ''}
              onChange={(e) => onChange({ ...auth, password: e.target.value })}
              placeholder="senha ou {{SENHA}}"
              autoComplete="off"
              className={FIELD}
            />
          </Field>
        </div>
      )}

      {type === 'none' && (
        <p className="text-xs text-muted-foreground">Nenhum header Authorization é adicionado. Um header manual na aba Headers continua valendo.</p>
      )}
    </div>
  );
};
