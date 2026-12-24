import React, { useCallback, useEffect, useState } from 'react';
import { Check, Copy, Power, RefreshCw } from 'lucide-react';
import { EMPTY_REMOTE_STATUS, type RemoteControlStatus } from '../../../../../shared/remoteControl';
import { useCopyToClipboard } from '../../../hooks/useCopyToClipboard';
import { showToast } from '../../ToastHost';
import { requestConfirm } from '../../ui/confirmService';
import { IconButton } from '../../ui/IconButton';
import { AppliesNowTag } from '../AppliesNowTag';
import { SETTINGS_BUTTON_CLASS, SETTINGS_PRIMARY_BUTTON_CLASS, SettingsCard } from '../SettingsCard';

/** Liga o servidor da rede local e mostra o QR para o celular controlar o app (só no app desktop). */
export const RemoteControlCard: React.FC = () => {
  const [status, setStatus] = useState<RemoteControlStatus>(EMPTY_REMOTE_STATUS);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const { copy, copiedKey } = useCopyToClipboard();

  const load = useCallback(async () => {
    try {
      setStatus(await window.electronAPI.getRemoteControlStatus());
      setLoadError(null);
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : String(err));
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  if (!status.supported && !loadError) return null;

  const change = async (fn: () => Promise<RemoteControlStatus>) => {
    setBusy(true);
    try {
      setStatus(await fn());
    } catch (err) {
      showToast(`Falha no controle remoto: ${err instanceof Error ? err.message : err}`, 'error');
    } finally {
      setBusy(false);
    }
  };

  const stop = async () => {
    const confirmed = await requestConfirm({
      title: 'Desligar o controle remoto?',
      message: 'O celular perde o acesso na hora. Ao ligar de novo, será preciso ler um QR novo.',
      confirmLabel: 'Desligar',
      tone: 'warning'
    });
    if (confirmed) await change(() => window.electronAPI.stopRemoteControl());
  };

  const title = 'Controle remoto pelo celular';
  if (loadError) {
    return (
      <SettingsCard title={title}>
        <div role="alert" className="flex flex-wrap items-center gap-3 text-xs text-danger">
          <span className="flex-1 min-w-48">Não foi possível ler o estado do controle remoto: {loadError}</span>
          <button type="button" onClick={() => void load()} className={SETTINGS_BUTTON_CLASS}>
            Tentar de novo
          </button>
        </div>
      </SettingsCard>
    );
  }

  return (
    <SettingsCard
      title={title}
      description="O celular, no mesmo Wi-Fi, abre uma página leve para ver o ambiente e acionar o Hub."
      actions={
        <>
          <AppliesNowTag />
          {status.running ? (
            <button type="button" disabled={busy} onClick={() => void stop()} className={SETTINGS_BUTTON_CLASS}>
              <Power className="w-3.5 h-3.5" /> Desligar
            </button>
          ) : (
            <button
              type="button"
              disabled={busy}
              onClick={() => void change(() => window.electronAPI.startRemoteControl())}
              className={SETTINGS_PRIMARY_BUTTON_CLASS}
            >
              <Power className="w-3.5 h-3.5" /> Ligar
            </button>
          )}
        </>
      }
    >
      {status.running && status.qrDataUrl ? (
        <div className="flex flex-col sm:flex-row gap-4 items-start text-xs">
          <img src={status.qrDataUrl} alt="QR do controle remoto" className="w-40 h-40 rounded-lg bg-white p-1" />
          <div className="space-y-2 min-w-0 flex-1">
            <p className="max-w-xl text-muted-foreground leading-relaxed">
              Aponte a câmera do celular para o QR. Ele muda toda vez que você liga ou troca a chave, e o antigo deixa de funcionar.
            </p>
            {status.urls.map((url) => (
              <div key={url} className="flex max-w-xl items-center gap-2 border-t border-border pt-2">
                <code className="min-w-0 flex-1 truncate font-mono text-[13px] text-foreground" title={url}>{url}</code>
                <IconButton
                  size="sm"
                  label="Copiar endereço"
                  icon={copiedKey === url ? <Check className="w-3.5 h-3.5 text-success" /> : <Copy className="w-3.5 h-3.5" />}
                  onClick={() => void copy(url)}
                />
              </div>
            ))}
            <button
              type="button"
              disabled={busy}
              onClick={() => void change(() => window.electronAPI.regenerateRemoteControlKey())}
              className={SETTINGS_BUTTON_CLASS}
            >
              <RefreshCw className="w-3.5 h-3.5" /> Trocar chave
            </button>
          </div>
        </div>
      ) : (
        <p className="max-w-3xl text-xs text-muted-foreground leading-relaxed">
          Ao ligar, o Windows pode perguntar se libera o Hub no firewall: marque “Redes privadas”. Só aparelhos da rede local (ou do
          Tailscale) conseguem entrar.
        </p>
      )}
      {status.error && (
        <p role="alert" className="text-xs text-danger">
          {status.error}
        </p>
      )}
    </SettingsCard>
  );
};
