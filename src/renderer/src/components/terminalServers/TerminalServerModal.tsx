import React, { useState } from 'react';
import type { TerminalServer, TerminalServerGroup } from '../../../../shared/types';
import { Modal } from '../ui/Modal';

interface TerminalServerModalProps {
  open: boolean;
  /** Servidor sendo editado; ausente = servidor novo. */
  server?: TerminalServer;
  groups: TerminalServerGroup[];
  /** Grupo já escolhido ao abrir pelo botão do grupo. */
  defaultGroupId?: string;
  onClose: () => void;
  onSave: (server: Partial<TerminalServer>) => Promise<boolean>;
}

const INPUT =
  'w-full bg-card border border-input rounded-[10px] px-3 py-2.5 text-sm text-foreground placeholder-muted-foreground focus:outline-hidden focus:ring-2 focus:ring-ring';

/** Cadastro de um servidor de Terminal Server: endereço, login salvo, grupo e observação. */
export const TerminalServerModal: React.FC<TerminalServerModalProps> = ({ open, server, groups, defaultGroupId, onClose, onSave }) => {
  const [name, setName] = useState(server?.name ?? '');
  const [host, setHost] = useState(server?.host ?? '');
  const [port, setPort] = useState(server?.port ? String(server.port) : '');
  const [username, setUsername] = useState(server?.username ?? '');
  const [domain, setDomain] = useState(server?.domain ?? '');
  const [password, setPassword] = useState('');
  const [removePassword, setRemovePassword] = useState(false);
  const [groupId, setGroupId] = useState(server?.groupId ?? defaultGroupId ?? '');
  const [notes, setNotes] = useState(server?.notes ?? '');
  const [saving, setSaving] = useState(false);

  const canSave = name.trim() !== '' && host.trim() !== '' && !saving;

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canSave) return;
    setSaving(true);
    const ok = await onSave({
      id: server?.id,
      name,
      host,
      port: port.trim() ? Number(port) : undefined,
      username,
      domain,
      // Em branco ao editar mantém a senha salva; a opção "remover" a apaga
      password,
      hasPassword: removePassword ? false : undefined,
      groupId: groupId || undefined,
      notes
    });
    setSaving(false);
    if (ok) onClose();
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      size="lg"
      title={server ? 'Editar servidor' : 'Novo servidor'}
      closeOnEscape={false}
      closeOnBackdrop={false}
      footer={
        <>
          <button type="button" onClick={onClose} className="px-3 py-2 rounded-xl text-xs font-bold border border-border hover:bg-muted cursor-pointer">
            Cancelar
          </button>
          <button
            type="submit"
            form="terminal-server-form"
            disabled={!canSave}
            className="px-4 py-2 bg-primary text-primary-foreground hover:bg-primary/90 rounded-xl text-xs font-bold cursor-pointer disabled:opacity-50"
          >
            Salvar
          </button>
        </>
      }
    >
      <form id="terminal-server-form" onSubmit={submit} className="grid grid-cols-1 sm:grid-cols-6 gap-3 text-xs">
        <Field id="rdp-name" label="Nome" className="sm:col-span-6" required>
          <input id="rdp-name" autoFocus value={name} onChange={(e) => setName(e.target.value)} className={INPUT} placeholder="Ex: QA 38 - Aplicação" />
        </Field>
        <Field id="rdp-host" label="Servidor (DNS ou IP)" className="sm:col-span-4" required>
          <input id="rdp-host" value={host} onChange={(e) => setHost(e.target.value)} className={`${INPUT} font-mono`} placeholder="Ex: qa38.empresa.local" />
        </Field>
        <Field id="rdp-port" label="Porta" className="sm:col-span-2">
          <input id="rdp-port" inputMode="numeric" value={port} onChange={(e) => setPort(e.target.value.replace(/\D/g, ''))} className={`${INPUT} font-mono`} placeholder="3389" />
        </Field>
        <Field id="rdp-user" label="Usuário" className="sm:col-span-3">
          <input id="rdp-user" value={username} onChange={(e) => setUsername(e.target.value)} autoComplete="off" className={INPUT} />
        </Field>
        <Field id="rdp-domain" label="Domínio" className="sm:col-span-3">
          <input id="rdp-domain" value={domain} onChange={(e) => setDomain(e.target.value)} autoComplete="off" className={INPUT} placeholder="Opcional" />
        </Field>
        <Field id="rdp-password" label="Senha" className="sm:col-span-3">
          <input
            id="rdp-password"
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            autoComplete="new-password"
            disabled={removePassword}
            className={INPUT}
            placeholder={server?.hasPassword ? 'Salva. Em branco mantém.' : 'Opcional'}
          />
        </Field>
        <Field id="rdp-group" label="Grupo" className="sm:col-span-3">
          <select id="rdp-group" value={groupId} onChange={(e) => setGroupId(e.target.value)} className={INPUT}>
            <option value="">Sem grupo</option>
            {groups.map((g) => (
              <option key={g.id} value={g.id}>
                {g.name}
              </option>
            ))}
          </select>
        </Field>
        {server?.hasPassword && (
          <label className="sm:col-span-6 flex items-center gap-2 text-muted-foreground cursor-pointer">
            <input type="checkbox" checked={removePassword} onChange={(e) => setRemovePassword(e.target.checked)} />
            Remover a senha salva deste servidor
          </label>
        )}
        <Field id="rdp-notes" label="Observação" className="sm:col-span-6">
          <input id="rdp-notes" value={notes} maxLength={500} onChange={(e) => setNotes(e.target.value)} className={INPUT} placeholder="Opcional" />
        </Field>
        <p className="sm:col-span-6 text-2xs text-muted-foreground leading-relaxed">
          A senha fica criptografada no Hub e só vai ao Windows por 30 segundos, na hora de conectar. Ela nunca é gravada no arquivo de conexão.
        </p>
      </form>
    </Modal>
  );
};

const Field: React.FC<{ id: string; label: string; className?: string; required?: boolean; children: React.ReactNode }> = ({
  id,
  label,
  className,
  required,
  children
}) => (
  <div className={`space-y-1 ${className ?? ''}`}>
    <label htmlFor={id} className="font-bold text-foreground">
      {label} {required && <span className="text-primary">*</span>}
    </label>
    {children}
  </div>
);
