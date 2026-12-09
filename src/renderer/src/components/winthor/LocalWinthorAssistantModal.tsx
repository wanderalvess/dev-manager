import React, { useMemo } from 'react';
import { AlertTriangle, CheckCircle2, ExternalLink, Info, RefreshCw, Sliders, XCircle } from 'lucide-react';
import { Modal } from '../ui/Modal';
import type { LocalWinthorState } from '../../hooks/containers/useLocalWinthor';
import { useLocalWshUpdate } from '../../hooks/containers/useLocalWshUpdate';
import { LocalWshUpdatePanel } from './LocalWshUpdatePanel';
import { useLocalWtaInstall } from '../../hooks/containers/useLocalWtaInstall';
import { LocalWtaInstallPanel } from './LocalWtaInstallPanel';
import { useLocalExtras } from '../../hooks/containers/useLocalExtras';
import { LocalExtrasPanel } from './LocalExtrasPanel';
import { buildLocalChecklist, localChecklistSummary, LOCAL_DOWNLOADS_URL, LOCAL_WSH_UPDATE_STEPS, type LocalCheckState } from '../../../../shared/localWinthorChecklist';

const STATE_ICON: Record<LocalCheckState, React.ReactNode> = {
  ok: <CheckCircle2 className="w-4 h-4 text-success" aria-label="Certo" />,
  warn: <AlertTriangle className="w-4 h-4 text-warning" aria-label="Atenção" />,
  fail: <XCircle className="w-4 h-4 text-danger" aria-label="Falta" />,
  info: <Info className="w-4 h-4 text-muted-foreground" aria-label="Informação" />
};

const openDownloads = () => void window.electronAPI?.openExternal?.(LOCAL_DOWNLOADS_URL);

interface LocalWinthorAssistantModalProps {
  open: boolean;
  onClose: () => void;
  local: LocalWinthorState;
}

/**
 * Assistente do ambiente no modo Local: confere o que está instalado no Windows (banco, WTA e WSH), diz o que falta
 * e leva ao download. Instala o WTA pelo instalador oficial (automático ou guiado); do WSH, baixa e abre o instalador
 * (primeira vez) ou troca o jar (atualização). O banco é da infraestrutura.
 */
export const LocalWinthorAssistantModal: React.FC<LocalWinthorAssistantModalProps> = ({ open, onClose, local }) => {
  const groups = useMemo(() => (local.status?.supported ? buildLocalChecklist(local.status) : []), [local.status]);
  const summary = useMemo(() => localChecklistSummary(groups), [groups]);
  const { refresh } = local;
  const wsh = useLocalWshUpdate(open && Boolean(local.status?.supported), () => void refresh());
  const wta = useLocalWtaInstall(open && Boolean(local.status?.supported), () => void refresh());
  const extras = useLocalExtras(open && Boolean(local.status?.supported));
  // Some ao instalar; continua à vista enquanto mostra o resultado de uma instalação recém-feita
  const showWtaInstall = wta.available && (!wta.info?.installed || Boolean(wta.result));

  return (
    <Modal
      open={open}
      onClose={onClose}
      size="lg"
      icon={<Sliders className="w-4 h-4" />}
      title="Assistente do ambiente local"
      description="Confere o que está instalado neste Windows e diz o que falta. O Hub não instala o banco; instala o WTA pelo instalador oficial e, do WSH, baixa o instalador e atualiza a versão."
      footer={
        <div className="flex items-center justify-between gap-2 w-full">
          <button type="button" onClick={() => { void local.refresh(); void wsh.reload(); void wta.reload(); void extras.reload(); }} disabled={local.loading} className="inline-flex items-center gap-1.5 h-9 px-3 rounded-lg border border-border bg-card hover:bg-muted text-sm font-medium text-foreground cursor-pointer disabled:opacity-50">
            <RefreshCw className={`w-3.5 h-3.5 ${local.loading ? 'animate-spin' : ''}`} /> Conferir de novo
          </button>
          <button type="button" onClick={onClose} className="h-9 px-4 rounded-lg bg-primary hover:bg-primary/90 text-primary-foreground text-sm font-semibold cursor-pointer">
            Fechar
          </button>
        </div>
      }
    >
      <div className="space-y-4 max-h-[60vh] overflow-y-auto pr-1">
        {local.error ? (
          <p className="text-sm text-danger" role="alert">{local.error}</p>
        ) : !local.status ? (
          <p className="text-sm text-muted-foreground" role="status">Lendo os serviços do Windows…</p>
        ) : !local.status.supported ? (
          <p className="text-sm text-muted-foreground">{local.status.note}</p>
        ) : (
          <>
            <p className={`text-sm font-medium ${summary.fail ? 'text-danger' : summary.warn ? 'text-warning' : 'text-success'}`} role="status">{summary.text}</p>

            {groups.map((group) => (
              <section key={group.id} aria-label={group.title} className="rounded-xl border border-border p-3.5 space-y-2.5">
                <h4 className="text-sm font-semibold text-foreground">{group.title}</h4>
                <ul className="space-y-2.5">
                  {group.items.map((item) => (
                    <li key={item.id} className="flex items-start gap-2.5">
                      <span className="mt-0.5 shrink-0">{STATE_ICON[item.state]}</span>
                      <div className="min-w-0 flex-1">
                        <div className="text-sm text-foreground">{item.title}</div>
                        {item.detail && <div className="text-xs text-muted-foreground leading-relaxed break-words select-text">{item.detail}</div>}
                      </div>
                      {item.action && (
                        <button type="button" onClick={openDownloads} className="shrink-0 inline-flex items-center gap-1 h-8 px-2.5 rounded-lg border border-border bg-card hover:bg-muted text-xs font-medium text-foreground cursor-pointer">
                          {item.action.label} <ExternalLink className="w-3 h-3" />
                        </button>
                      )}
                    </li>
                  ))}
                </ul>
              </section>
            ))}

            {showWtaInstall && <LocalWtaInstallPanel wta={wta} />}

            {wsh.available ? (
              <LocalWshUpdatePanel wsh={wsh} />
            ) : (
              <section aria-label="Atualizar o WSH" className="rounded-xl border border-border p-3.5 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <h4 className="text-sm font-semibold text-foreground">Atualizar o WSH para uma versão nova</h4>
                  <button type="button" onClick={openDownloads} className="shrink-0 inline-flex items-center gap-1 h-8 px-2.5 rounded-lg border border-border bg-card hover:bg-muted text-xs font-medium text-foreground cursor-pointer">
                    Abrir Downloads <ExternalLink className="w-3 h-3" />
                  </button>
                </div>
                <ol className="list-decimal pl-5 space-y-1.5 text-xs text-muted-foreground leading-relaxed">
                  {LOCAL_WSH_UPDATE_STEPS.map((step) => (
                    <li key={step}>{step}</li>
                  ))}
                </ol>
              </section>
            )}

            {extras.available && <LocalExtrasPanel extras={extras} />}
          </>
        )}
      </div>
    </Modal>
  );
};
