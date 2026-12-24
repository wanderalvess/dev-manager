import React, { useState } from 'react';
import { CheckCircle2, HelpCircle, Loader2, PackageCheck, XCircle } from 'lucide-react';
import type { InstallCheck } from '../../../../shared/routine801Plan';
import { channelLabel, isReleased } from '../../../../shared/routine801Services';
import type { Routine801InstallState } from '../../hooks/routine801/useRoutine801Install';
import { Modal } from '../ui/Modal';
import { CopyButton } from '../quality/scenarios/CopyButton';
import { Note, PRIMARY_CLASS, SECONDARY_CLASS } from '../routines/areaUi';
import { Routine801PlanChecks } from './Routine801PlanChecks';

interface Routine801PlanModalProps {
  install: Routine801InstallState;
  serverUrl: string;
  /** Últimas linhas do console durante a instalação. */
  lastLog?: string;
}

const RESULT: Record<InstallCheck['state'], { Icon: typeof CheckCircle2; className: string; text: (c: InstallCheck) => string }> = {
  confirmed: { Icon: CheckCircle2, className: 'text-success', text: () => 'instalada' },
  unchanged: { Icon: XCircle, className: 'text-danger', text: (c) => (c.encontrada ? `continua na ${c.encontrada}` : 'não foi instalada') },
  unknown: { Icon: HelpCircle, className: 'text-warning', text: () => 'não deu para confirmar' }
};

const Waiting: React.FC<{ children: React.ReactNode; detail?: string }> = ({ children, detail }) => (
  <div role="status" className="flex items-start gap-3 py-6 text-sm">
    <Loader2 className="w-5 h-5 shrink-0 animate-spin text-primary" />
    <div className="min-w-0">
      <p>{children}</p>
      {detail && <p className="mt-1 font-mono text-xs text-muted-foreground break-words">{detail}</p>}
    </div>
  </div>
);

/** Plano, confirmação e resultado da instalação de serviços da 801 numa janela só. */
export const Routine801PlanModal: React.FC<Routine801PlanModalProps> = ({ install, serverUrl, lastLog }) => {
  const { flow, busy, via } = install;
  const [accepted, setAccepted] = useState(false);
  if (!flow) return null;

  const viaText = via === 'api' ? 'pela API do WTA' : 'pelo console';
  const plan = 'plan' in flow ? flow.plan : null;
  const extra = plan?.items.filter((i) => i.requiredBy) ?? [];
  const homologation = plan?.items.filter((i) => !isReleased(i.feature)) ?? [];
  const blocked = !!plan && plan.conflicts.length > 0;
  const needsAccept = !!plan && plan.unverified.length > 0;

  const titles = {
    planning: 'Conferindo as dependências',
    review: blocked ? 'Há conflito de dependências' : `Instalar ${plan?.items.length ?? 0} serviço(s) no Karaf?`,
    installing: via === 'api' ? 'Instalando no WTA' : 'Instalando no Karaf',
    verifying: 'Conferindo o que ficou instalado',
    done: 'Resultado',
    failed: 'Não deu para montar o plano'
  };

  const footer = (
    <div className="flex w-full flex-wrap items-center justify-end gap-2">
      <button type="button" onClick={install.close} disabled={busy} className={SECONDARY_CLASS}>
        {flow.phase === 'review' && !blocked ? 'Cancelar' : 'Fechar'}
      </button>
      {flow.phase === 'review' && !blocked && (
        <button type="button" onClick={() => void install.confirm()} disabled={needsAccept && !accepted} className={PRIMARY_CLASS}>
          Instalar {flow.plan.items.length}
        </button>
      )}
      {flow.phase === 'failed' && (
        <button type="button" onClick={() => void install.start(flow.requested)} className={PRIMARY_CLASS}>Tentar de novo</button>
      )}
    </div>
  );

  return (
    <Modal open onClose={install.close} size="lg" zIndexClass="z-60" dismissible={!busy} title={titles[flow.phase]} icon={<PackageCheck className="w-4 h-4 text-primary" />} footer={footer}>
      {flow.phase === 'planning' && <Waiting>Lendo o que está instalado e o features.xml de cada versão. A primeira leitura pode levar um minuto.</Waiting>}
      {flow.phase === 'installing' && <Waiting detail={lastLog}>{via === 'api' ? 'O WTA' : 'O Karaf'} está instalando {flow.plan.items.length} serviço(s). Não feche o Hub.</Waiting>}
      {flow.phase === 'verifying' && <Waiting>Relendo as versões e os bundles no Karaf.</Waiting>}
      {flow.phase === 'failed' && <Note tone="danger" role="alert">{flow.message}</Note>}

      {flow.phase === 'review' && (
        <div className="space-y-3 text-[13px]">
          <p>
            Destino: {via === 'api' ? <strong className="font-mono">{serverUrl}</strong> : <strong>o Karaf das Configurações</strong>}, {viaText}. Os serviços reiniciam durante a troca, e o Hub não desfaz a instalação.
          </p>
          <ol className="max-h-56 overflow-y-auto rounded-[10px] border border-border divide-y divide-border/60">
            {flow.plan.items.map(({ feature: f, instalada, requiredBy }) => (
              <li key={f.nome} className="flex flex-wrap items-baseline gap-x-3 px-3 py-2">
                <span className="min-w-0 flex-1 font-mono text-xs font-semibold break-words">
                  {f.nome}
                  {requiredBy && <span className="block font-sans font-normal text-muted-foreground">exigido por {requiredBy}</span>}
                </span>
                <span className="font-mono text-xs">{instalada ?? 'nova'} → {f.versao}</span>
                <span className={`text-xs ${isReleased(f) ? 'text-success' : 'text-warning'}`}>{channelLabel(f.status)}</span>
              </li>
            ))}
          </ol>
          {extra.length > 0 && !blocked && <Note>{extra.length} serviço(s) entraram no plano porque os escolhidos exigem, e são instalados antes deles.</Note>}
          {homologation.length > 0 && !blocked && <Note tone="warning">{homologation.length} versão(ões) não liberada(s) para produção: use só em ambiente de teste.</Note>}
          <section aria-label="Dependências" className="space-y-2">
            <h3 className="text-sm font-semibold">Dependências</h3>
            <Routine801PlanChecks plan={flow.plan} showItem />
          </section>
          {needsAccept && !blocked && (
            <label className="flex items-start gap-2 cursor-pointer">
              <input type="checkbox" checked={accepted} onChange={(e) => setAccepted(e.target.checked)} className="mt-0.5 h-4 w-4 rounded border-border" />
              Instalar mesmo sem conferir os pontos acima
            </label>
          )}
        </div>
      )}

      {flow.phase === 'done' && (
        <div className="space-y-3 text-[13px]">
          {!flow.result.success && <Note tone="danger" role="alert"><span className="whitespace-pre-wrap">{flow.result.output.slice(0, 1200)}</span></Note>}
          {flow.verify ? (
            <ul className="rounded-[10px] border border-border divide-y divide-border/60">
              {flow.verify.checks.map((c) => {
                const r = RESULT[c.state];
                return (
                  <li key={c.nome} className="flex items-center gap-2.5 px-3 py-2">
                    <r.Icon className={`w-4 h-4 shrink-0 ${r.className}`} />
                    <span className="min-w-0 flex-1 font-mono text-xs break-words">{c.nome} {c.versao}</span>
                    <span className={`text-xs font-semibold ${r.className}`}>{r.text(c)}</span>
                  </li>
                );
              })}
            </ul>
          ) : (
            <Note tone="warning">Não deu para reler as versões. Use Reconsultar antes de considerar a instalação feita.</Note>
          )}
          {flow.verify?.checks.some((c) => c.state === 'unchanged') && flow.result.success && (
            <Note tone="warning">
              O WTA aceitou o pedido, mas a versão não mudou. A instalação pode ainda estar rodando: espere um minuto e use Reconsultar. Se continuar igual, procure o nome do serviço no log do Karaf.
            </Note>
          )}
          {!!flow.verify?.newBroken.length && (
            <div role="alert" className="rounded-[10px] bg-danger/10 px-3 py-2 space-y-2">
              <p className="font-semibold text-danger">Bundles com problema depois da instalação</p>
              <ul className="font-mono text-xs space-y-0.5 break-words">{flow.verify.newBroken.map((b) => <li key={b}>{b}</li>)}</ul>
              <p>Rode no console do Karaf (Ctrl+`) para ver o que falta em cada um:</p>
              <div className="flex items-center justify-between gap-2 rounded-lg bg-card px-2.5 py-1.5 font-mono text-xs">
                bundle:diag
                <CopyButton iconOnly label="Copiar o comando" getText={() => 'bundle:diag'} done="Comando copiado." />
              </div>
            </div>
          )}
          {flow.verify && !flow.verify.bundlesChecked && <Note>Os bundles não foram conferidos, porque o console do Karaf não respondeu.</Note>}
        </div>
      )}
    </Modal>
  );
};
