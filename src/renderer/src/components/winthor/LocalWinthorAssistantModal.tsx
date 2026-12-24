import React, { useMemo, useState } from 'react';
import { AlertTriangle, BookOpen, CheckCircle2, ExternalLink, Info, Layers2, RefreshCw, Sliders, XCircle } from 'lucide-react';
import { Modal } from '../ui/Modal';
import { CopyCommand } from './CopyCommand';
import { Routine801CatalogModal } from '../Routine801CatalogModal';
import type { LocalWinthorState } from '../../hooks/containers/useLocalWinthor';
import { useLocalWshUpdate } from '../../hooks/containers/useLocalWshUpdate';
import { LocalWshUpdatePanel } from './LocalWshUpdatePanel';
import { useLocalWtaInstall } from '../../hooks/containers/useLocalWtaInstall';
import { LocalWtaInstallPanel } from './LocalWtaInstallPanel';
import { useLocalDesktopInstall } from '../../hooks/containers/useLocalDesktopInstall';
import { LocalDesktopInstallPanel } from './LocalDesktopInstallPanel';
import { useLocalExtras } from '../../hooks/containers/useLocalExtras';
import { LocalExtrasPanel } from './LocalExtrasPanel';
import { buildLocalChecklist, localChecklistSummary, LOCAL_DOWNLOADS_URL, LOCAL_WSH_UPDATE_STEPS, type LocalCheckItem, type LocalCheckOwner, type LocalCheckState } from '../../../../shared/localWinthorChecklist';

const STATE_ICON: Record<LocalCheckState, React.ReactNode> = {
  ok: <CheckCircle2 className="w-4 h-4 text-success" aria-label="Certo" />,
  warn: <AlertTriangle className="w-4 h-4 text-warning" aria-label="Atenção" />,
  fail: <XCircle className="w-4 h-4 text-danger" aria-label="Falta" />,
  info: <Info className="w-4 h-4 text-muted-foreground" aria-label="Informação" />
};

const OWNER_LABEL: Record<LocalCheckOwner, string> = { hub: 'O Hub instala', infra: 'Por chamado', person: 'Você faz' };

const ManualLink: React.FC<{ onClick: () => void; label: string }> = ({ onClick, label }) => (
  <button type="button" onClick={onClick} aria-label={label} className="shrink-0 inline-flex items-center gap-1.5 text-xs font-medium text-primary hover:underline cursor-pointer">
    <BookOpen className="w-3.5 h-3.5" /> Ver no guia
  </button>
);

const openDownloads = () => void window.electronAPI?.openExternal?.(LOCAL_DOWNLOADS_URL);

interface LocalWinthorAssistantModalProps {
  open: boolean;
  onClose: () => void;
  local: LocalWinthorState;
  /** Abre o guia "Montagem do ambiente WinThor" na seção */
  onOpenManual: (section: string) => void;
}

/**
 * Assistente do ambiente no modo Local: confere o que está instalado no Windows (banco, WTA, WinThor e WSH), diz o que falta
 * e quem faz cada etapa, com o link para o guia. À direita, instala o WTA e o WSH pelos instaladores oficiais (sem telas
 * ou guiado), copia o WinThor, atualiza o WSH e instala os complementos do PDV. O banco é da infraestrutura.
 */
export const LocalWinthorAssistantModal: React.FC<LocalWinthorAssistantModalProps> = ({ open, onClose, local, onOpenManual }) => {
  const desktop = useLocalDesktopInstall(open && Boolean(local.status?.supported));
  const desktopStatus = desktop.info?.status;
  const groups = useMemo(() => (local.status?.supported ? buildLocalChecklist(local.status, desktopStatus) : []), [local.status, desktopStatus]);
  const summary = useMemo(() => localChecklistSummary(groups), [groups]);
  const { refresh } = local;
  const wsh = useLocalWshUpdate(open && Boolean(local.status?.supported), () => void refresh());
  const wta = useLocalWtaInstall(open && Boolean(local.status?.supported), () => void refresh());
  const extras = useLocalExtras(open && Boolean(local.status?.supported));
  // Some ao instalar; continua à vista enquanto mostra o resultado de uma instalação recém-feita
  const [search801, setSearch801] = useState<string | null>(null);
  // 127.0.0.1, como a conferência do login: `localhost` pode cair no ::1 de um proxy do WSL, que leva a outro WTA
  const wtaUrl = `http://127.0.0.1:${local.status?.wta.httpPort ?? ''}`;
  const runAction = (action: NonNullable<LocalCheckItem['action']>) => {
    if (action.id === 'open-801') setSearch801(action.value ?? '');
    else if (action.id === 'open-wta-setup') void window.electronAPI?.openExternal?.(`${wtaUrl}/instalador`);
    else openDownloads();
  };
  const showWtaInstall = wta.available && (!wta.info?.installed || Boolean(wta.result));

  return (
    <Modal
      open={open}
      onClose={onClose}
      size="full"
      icon={<Sliders className="w-4 h-4" />}
      title="Assistente do ambiente local (Windows)"
      description="Siga as etapas da esquerda, em ordem. O que o Hub instala por você fica à direita. O banco Oracle e a ativação do WinThor são por chamado."
      footer={
        <div className="flex items-center justify-between gap-2 w-full">
          <button type="button" onClick={() => { void local.refresh(); void wsh.reload(); void wta.reload(); void desktop.reload(); void extras.reload(); }} disabled={local.loading} className="inline-flex items-center gap-1.5 h-9 px-3 rounded-lg border border-border bg-card hover:bg-muted text-sm font-medium text-foreground cursor-pointer disabled:opacity-50">
            <RefreshCw className={`w-3.5 h-3.5 ${local.loading ? 'animate-spin' : ''}`} /> Conferir de novo
          </button>
          <button type="button" onClick={onClose} className="h-9 px-4 rounded-lg bg-primary hover:bg-primary/90 text-primary-foreground text-sm font-semibold cursor-pointer">
            Fechar
          </button>
        </div>
      }
    >
      <div className="space-y-4 pb-3">
        {local.error ? (
          <p className="text-sm text-danger" role="alert">{local.error}</p>
        ) : !local.status ? (
          <p className="text-sm text-muted-foreground" role="status">Lendo os serviços do Windows…</p>
        ) : !local.status.supported ? (
          <p className="text-sm text-muted-foreground">{local.status.note}</p>
        ) : (
          <>
            <p className={`text-sm font-medium ${summary.fail ? 'text-danger' : summary.warn ? 'text-warning' : 'text-success'}`} role="status">{summary.text}</p>

            <div className="grid grid-cols-1 xl:grid-cols-2 gap-5 items-start">
              <div className="space-y-4 min-w-0">
                {groups.map((group) => (
                  <section key={group.id} aria-label={group.title} className="rounded-xl border border-border p-3.5 space-y-2.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <h4 className="text-sm font-semibold text-foreground">{group.title}</h4>
                      <span className="px-2 py-0.5 rounded-full bg-muted text-2xs font-medium text-muted-foreground">{OWNER_LABEL[group.owner]}</span>
                      <span className="flex-1" />
                      <ManualLink onClick={() => onOpenManual(group.manual)} label={`Ver no guia: ${group.title}`} />
                    </div>
                    <ul className="space-y-2.5">
                      {group.items.map((item) => (
                        <li key={item.id} className="flex items-start gap-2.5">
                          <span className="mt-0.5 shrink-0">{STATE_ICON[item.state]}</span>
                          <div className="min-w-0 flex-1">
                            <div className="text-sm text-foreground">{item.title}</div>
                            {item.detail && <div className="text-xs text-muted-foreground leading-relaxed break-words select-text">{item.detail}</div>}
                            {item.command && <CopyCommand command={item.command} />}
                          </div>
                          {item.manual && item.manual !== group.manual && <ManualLink onClick={() => onOpenManual(item.manual!)} label={`Ver no guia: ${item.title}`} />}
                          {item.action && (
                            <button type="button" onClick={() => runAction(item.action!)} className="shrink-0 inline-flex items-center gap-1 h-8 px-2.5 rounded-lg border border-border bg-card hover:bg-muted text-xs font-medium text-foreground cursor-pointer">
                              {item.action.label} {item.action.id === 'open-801' ? <Layers2 className="w-3 h-3" /> : <ExternalLink className="w-3 h-3" />}
                            </button>
                          )}
                        </li>
                      ))}
                    </ul>
                  </section>
                ))}

              </div>
              <div className="space-y-4 min-w-0">
                {showWtaInstall && <LocalWtaInstallPanel wta={wta} />}

                {desktop.available && <LocalDesktopInstallPanel desktop={desktop} wtaUrl={wtaUrl} wtaReady={local.status.wta.loginReady === true} />}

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

                {extras.available && <LocalExtrasPanel extras={extras} onOpenManual={onOpenManual} />}
              </div>
            </div>
          </>
        )}
      </div>
      {search801 !== null && (
        <Routine801CatalogModal
          target={{ serverUrl: wtaUrl, search: search801 }}
          onClose={() => {
            setSearch801(null);
            void refresh();
          }}
        />
      )}
    </Modal>
  );
};
