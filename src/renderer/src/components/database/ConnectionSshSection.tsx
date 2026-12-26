import React from 'react';
import { FolderOpen, ShieldCheck } from 'lucide-react';
import type { DatabaseConnectionConfig, SshTunnelConfig } from '../../../../shared/types';
import { DEFAULT_SSH_PORT } from '../../../../shared/sshTunnel';

interface ConnectionSshSectionProps {
  editingConn: Partial<DatabaseConnectionConfig>;
  setEditingConn: React.Dispatch<React.SetStateAction<Partial<DatabaseConnectionConfig>>>;
}

const EMPTY: SshTunnelConfig = { enabled: false, host: '', user: '', auth: 'password' };
const INPUT = 'w-full bg-background border border-border/70 rounded-md p-2 text-foreground focus:outline-hidden focus:border-primary font-mono text-xs';

interface FieldProps extends Omit<React.InputHTMLAttributes<HTMLInputElement>, 'onChange' | 'value'> {
  label: string;
  value: string | number | undefined;
  onChange: (value: string) => void;
  children?: React.ReactNode;
}

const Field: React.FC<FieldProps> = ({ label, value, onChange, className = '', children, ...input }) => (
  <div className={className}>
    <label className="block">
      <span className="block font-medium text-foreground mb-1">{label}</span>
      <span className="flex items-center gap-1.5">
        <input {...input} value={value ?? ''} onChange={(e) => onChange(e.target.value)} className={INPUT} />
        {children}
      </span>
    </label>
  </div>
);

/** Túnel SSH: o banco é alcançado a partir de um servidor intermediário. */
export const ConnectionSshSection: React.FC<ConnectionSshSectionProps> = ({ editingConn, setEditingConn }) => {
  const ssh = editingConn.ssh ?? EMPTY;
  const set = (patch: Partial<SshTunnelConfig>) => setEditingConn((prev) => ({ ...prev, ssh: { ...(prev.ssh ?? EMPTY), ...patch } }));
  // Outro servidor tem outra chave: a confirmação anterior não vale para ele
  const setServer = (patch: Partial<SshTunnelConfig>) => set({ ...patch, hostKey: undefined });
  const saved = (has: boolean | undefined, value: string | undefined) => (has && !value ? '(Salva. Em branco mantém)' : undefined);

  const browseKey = async () => {
    const file = await window.electronAPI?.selectFile?.({ defaultPath: ssh.keyPath || undefined, filters: [{ name: 'Todos os arquivos (*.*)', extensions: ['*'] }] });
    if (file) set({ keyPath: file });
  };

  return (
    <div className="md:col-span-2 p-2.5 rounded-lg border border-border/60 bg-muted/20 space-y-2 text-xs">
      <label className="flex items-center space-x-2 cursor-pointer font-medium text-foreground">
        <input type="checkbox" checked={ssh.enabled} onChange={(e) => set({ enabled: e.target.checked })} className="rounded border-border text-primary focus:ring-0 cursor-pointer" />
        <span>Conectar por túnel SSH</span>
      </label>
      {!ssh.enabled ? (
        <p className="text-2xs text-muted-foreground pl-5">Para banco que só aceita conexão a partir de outro servidor.</p>
      ) : (
        <div className="pl-5 space-y-2">
          <p className="text-2xs text-muted-foreground">
            O Host e a Porta do banco, acima, passam a ser vistos a partir do servidor SSH. Se o banco está nesse mesmo servidor, use 127.0.0.1.
          </p>
          <div className="grid grid-cols-6 gap-2">
            <Field label="Servidor SSH" required value={ssh.host} onChange={(host) => setServer({ host })} placeholder="IP ou nome" className="col-span-3" />
            <Field
              label="Porta SSH"
              type="number"
              min={1}
              max={65535}
              value={ssh.port}
              onChange={(port) => setServer({ port: port ? Number(port) : undefined })}
              placeholder={String(DEFAULT_SSH_PORT)}
              className="col-span-1"
            />
            <Field label="Usuário SSH" required value={ssh.user} onChange={(user) => set({ user })} autoComplete="off" className="col-span-2" />
          </div>
          <div className="flex items-center gap-4 text-muted-foreground" role="radiogroup" aria-label="Autenticação SSH">
            <span className="font-medium text-foreground">Entrar com</span>
            {(['password', 'key'] as const).map((auth) => (
              <label key={auth} className="flex items-center gap-1.5 cursor-pointer">
                <input type="radio" name="sshAuth" checked={ssh.auth === auth} onChange={() => set({ auth })} className="text-primary focus:ring-0 cursor-pointer" />
                <span>{auth === 'password' ? 'Senha' : 'Chave privada'}</span>
              </label>
            ))}
          </div>
          {ssh.auth === 'password' ? (
            <Field
              label="Senha SSH"
              type="password"
              autoComplete="new-password"
              value={ssh.password}
              onChange={(password) => set({ password })}
              placeholder={saved(ssh.hasPassword, ssh.password)}
              className="md:w-1/2"
            />
          ) : (
            <div className="grid grid-cols-2 gap-2">
              <Field label="Arquivo da chave privada" required value={ssh.keyPath} onChange={(keyPath) => set({ keyPath })} placeholder="Ex: C:\Users\voce\.ssh\id_ed25519">
                {typeof window.electronAPI?.selectFile === 'function' && (
                  <button
                    type="button"
                    onClick={() => void browseKey()}
                    title="Escolher o arquivo da chave"
                    aria-label="Escolher o arquivo da chave"
                    className="p-2 bg-muted hover:bg-muted/80 text-muted-foreground hover:text-foreground rounded-md border border-border/70 cursor-pointer shrink-0"
                  >
                    <FolderOpen className="w-3.5 h-3.5" />
                  </button>
                )}
              </Field>
              <Field
                label="Frase da chave (se tiver)"
                type="password"
                autoComplete="new-password"
                value={ssh.passphrase}
                onChange={(passphrase) => set({ passphrase })}
                placeholder={saved(ssh.hasPassphrase, ssh.passphrase)}
              />
            </div>
          )}
          {ssh.hostKey ? (
            <p className="flex flex-wrap items-center gap-1.5 text-2xs text-success">
              <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
              Servidor confirmado: <span className="font-mono break-all select-text">{ssh.hostKey}</span>
            </p>
          ) : (
            <p className="text-2xs text-muted-foreground">Use Testar Conexão antes de salvar: o Hub mostra a identificação do servidor para você confirmar.</p>
          )}
        </div>
      )}
    </div>
  );
};
