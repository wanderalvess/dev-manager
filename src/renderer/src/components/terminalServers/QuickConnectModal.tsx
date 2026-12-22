import React, { useState } from 'react';
import type { RdpQuickConnectInput } from '../../../../shared/types';
import { Modal } from '../ui/Modal';

const INPUT =
  'w-full bg-card border border-input rounded-[10px] px-3 py-2.5 text-sm text-foreground placeholder-muted-foreground focus:outline-hidden focus:ring-2 focus:ring-ring';

/** Conexão rápida: abre uma sessão numa aba sem cadastrar o servidor. Dá para salvar depois, pela barra de abas. */
export const QuickConnectModal: React.FC<{ onClose: () => void; onConnect: (input: RdpQuickConnectInput) => Promise<boolean> }> = ({ onClose, onConnect }) => {
  const [host, setHost] = useState('');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [connecting, setConnecting] = useState(false);
  const canConnect = host.trim() !== '' && !connecting;

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canConnect) return;
    setConnecting(true);
    const ok = await onConnect({ host, username, password });
    setConnecting(false);
    if (ok) onClose();
  };

  return (
    <Modal
      open
      onClose={onClose}
      size="md"
      title="Conexão rápida"
      closeOnEscape={false}
      closeOnBackdrop={false}
      footer={
        <>
          <button type="button" onClick={onClose} className="px-3 py-2 rounded-xl text-xs font-bold border border-border hover:bg-muted cursor-pointer">
            Cancelar
          </button>
          <button type="submit" form="rdp-quick-form" disabled={!canConnect} className="px-4 py-2 bg-primary text-primary-foreground hover:bg-primary/90 rounded-xl text-xs font-bold cursor-pointer disabled:opacity-50">
            {connecting ? 'Abrindo…' : 'Conectar'}
          </button>
        </>
      }
    >
      <form id="rdp-quick-form" onSubmit={submit} className="space-y-3 text-xs">
        <div className="space-y-1">
          <label htmlFor="rdp-quick-host" className="font-bold text-foreground">
            Servidor <span className="text-primary">*</span>
          </label>
          <input id="rdp-quick-host" autoFocus value={host} onChange={(e) => setHost(e.target.value)} className={`${INPUT} font-mono`} placeholder="servidor ou servidor:porta" />
        </div>
        <div className="space-y-1">
          <label htmlFor="rdp-quick-user" className="font-bold text-foreground">
            Usuário
          </label>
          <input id="rdp-quick-user" value={username} onChange={(e) => setUsername(e.target.value)} autoComplete="off" className={INPUT} placeholder="usuário ou DOMÍNIO\usuário" />
        </div>
        <div className="space-y-1">
          <label htmlFor="rdp-quick-password" className="font-bold text-foreground">
            Senha
          </label>
          <input id="rdp-quick-password" type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="new-password" className={INPUT} placeholder="Em branco, o Windows pede ao conectar" />
        </div>
        <p className="text-2xs text-muted-foreground leading-relaxed">
          Nada é gravado: o servidor e a senha valem só enquanto a aba estiver aberta. Para guardar, use Salvar conexão na barra de abas.
        </p>
      </form>
    </Modal>
  );
};
