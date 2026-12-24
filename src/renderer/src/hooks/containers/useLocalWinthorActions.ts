import { useCallback, useRef, useState } from 'react';
import type { LocalWinthorStatus } from '../../../../shared/localWinthorEnv';
import { requestConfirm, showNotice } from '../../components/ui/confirmService';
import { showToast } from '../../components/ToastHost';
import { getAppPage } from '../../utils/appPages';
import { LOCAL_ROLE_LABEL, localRolePlan, localStartPlan, localStepDone, localStopPlan, type LocalPlan, type LocalRole, type LocalStep } from '../../utils/localWinthorActions';
import type { SequenceProgress } from './useContainerSequenceProgress';
import type { LocalWinthorState } from './useLocalWinthor';

const POLL_MS = 2000;
/** O serviço muda de estado em segundos; o WTA (Karaf) leva minutos até o login responder e também para parar. */
const WAIT_SERVICE_MS = 90_000;
const WAIT_WTA_LOGIN_MS = 10 * 60_000;
const WAIT_WTA_STOP_MS = 4 * 60_000;

const stepLimit = (step: LocalStep, action: 'start' | 'stop') =>
  step.wait === 'wta-login' ? WAIT_WTA_LOGIN_MS : action === 'stop' && step.role === 'wta' ? WAIT_WTA_STOP_MS : WAIT_SERVICE_MS;

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * Ligar e parar o ambiente WinThor local: chama os serviços do Windows na ordem (banco → WTA → WSH; na parada,
 * WSH → WTA) e espera cada passo terminar antes do próximo. O Windows só deixa mexer em serviço com o Hub aberto
 * como administrador; sem isso, a falha vira um aviso que diz exatamente isso.
 */
export function useLocalWinthorActions(local: LocalWinthorState) {
  const [progress, setProgress] = useState<SequenceProgress>({ running: false });
  const busy = useRef(false);
  const { refresh } = local;

  const readStatus = useCallback(async (): Promise<LocalWinthorStatus | null> => {
    const res = await window.electronAPI?.getLocalWinthorStatus?.();
    return res?.success ? res.status : null;
  }, []);

  const waitStep = useCallback(
    async (step: LocalStep, action: 'start' | 'stop', index: number, total: number): Promise<boolean> => {
      const limit = stepLimit(step, action);
      const started = Date.now();
      while (Date.now() - started < limit) {
        const status = await readStatus();
        if (status && localStepDone(status, step, action)) return true;
        setProgress({
          running: true,
          currentName: step.label,
          index,
          total,
          waitingSeconds: Math.round((Date.now() - started) / 1000),
          message: action === 'stop' ? 'Esperando o serviço parar' : step.wait === 'wta-login' ? 'Esperando o login do WTA responder (costuma levar de 5 a 10 minutos)' : 'Esperando o serviço ficar em execução'
        });
        await sleep(POLL_MS);
      }
      return false;
    },
    [readStatus]
  );

  const run = useCallback(
    async (plan: LocalPlan, action: 'start' | 'stop', doneText: string) => {
      const api = window.electronAPI;
      if (busy.current || !api?.startService || !api?.stopService) return;
      if (!plan.steps.length) {
        if (plan.notes.length) await showNotice({ title: 'Nada para o Hub fazer aqui', message: plan.notes.join('\n\n'), tone: 'warning' });
        else showToast(action === 'start' ? 'Já está tudo no ar.' : 'Já está parado.');
        return;
      }
      busy.current = true;
      const verb = action === 'start' ? 'ligar' : 'parar';
      try {
        for (const [i, step] of plan.steps.entries()) {
          setProgress({ running: true, currentName: step.label, index: i + 1, total: plan.steps.length, message: action === 'start' ? 'Ligando o serviço' : 'Parando o serviço' });
          for (const name of step.services) {
            const ok = action === 'start' ? await api.startService(name) : await api.stopService(name);
            if (!ok) {
              const isAdmin = await api.checkAdmin?.().catch(() => true);
              await showNotice({
                title: `Não consegui ${verb} ${step.label}`,
                message: isAdmin
                  ? `O Windows recusou ${verb} o serviço "${name}". Veja o motivo no services.msc ou no Visualizador de Eventos.`
                  : `O Windows só deixa ${verb} serviços com permissão de administrador. Feche o Hub, abra de novo com "Executar como administrador" e repita. (Serviço: ${name})`,
                tone: 'danger'
              });
              return;
            }
          }
          if (!(await waitStep(step, action, i + 1, plan.steps.length))) {
            await showNotice({
              title: `${step.label} não ${action === 'start' ? 'subiu' : 'parou'} a tempo`,
              message:
                step.wait === 'wta-login'
                  ? `O login do WTA não respondeu em 10 minutos, então o WSH não foi ligado. Se é a primeira vez, conclua a configuração inicial (Assistente do ambiente › Abrir a configuração). Se já foi feita, o WTA pode ter travado: reinicie-o e veja o log na tela ${getAppPage('karaf').label}.`
                  : `O serviço não mudou de estado em ${Math.round(stepLimit(step, action) / 1000)} segundos. Confira no services.msc. Os passos seguintes não foram feitos.`,
              tone: 'warning'
            });
            return;
          }
        }
        showToast(doneText);
        if (plan.notes.length) await showNotice({ title: 'Feito, com uma observação', message: plan.notes.join('\n\n'), tone: 'primary' });
      } finally {
        busy.current = false;
        setProgress({ running: false });
        void refresh();
      }
    },
    [refresh, waitStep]
  );

  const startAll = useCallback(
    async (opts: { wtaByBat?: boolean } = {}) => {
      const status = await readStatus();
      if (status) await run(localStartPlan(status, opts), 'start', opts.wtaByBat ? 'Banco no ar.' : 'Ambiente local no ar.');
    },
    [readStatus, run]
  );

  const stopAll = useCallback(async () => {
    const status = await readStatus();
    if (!status) return;
    const plan = localStopPlan(status);
    if (plan.steps.length) {
      const ok = await requestConfirm({
        title: 'Parar o WinThor local?',
        message: `Vou parar, nesta ordem: ${plan.steps.map((s) => s.label).join(' e depois ')}. Quem estiver usando o portal é desconectado. O banco Oracle continua ligado.`,
        tone: 'warning'
      });
      if (!ok) return;
    }
    await run(plan, 'stop', 'WTA e WSH parados.');
  }, [readStatus, run]);

  const startRole = useCallback(
    async (role: LocalRole) => {
      const status = await readStatus();
      if (status) await run(localRolePlan(status, role, 'start'), 'start', `${LOCAL_ROLE_LABEL[role]} no ar.`);
    },
    [readStatus, run]
  );

  const stopRole = useCallback(
    async (role: LocalRole) => {
      const status = await readStatus();
      if (!status) return;
      const plan = localRolePlan(status, role, 'stop');
      if (plan.steps.length) {
        const ok = await requestConfirm({
          title: `Parar ${LOCAL_ROLE_LABEL[role]}?`,
          message:
            role === 'oracle'
              ? 'Parar o banco derruba o WTA, o WSH e qualquer ferramenta conectada nele (PL/SQL, DBeaver, o WinThor desktop). Tem certeza?'
              : role === 'wta'
                ? 'Quem estiver usando o portal é desconectado, e o WSH fica sem o WTA até ele voltar.'
                : 'As integrações param até o WSH voltar. É o estado certo para atualizar layouts na rotina 2650.',
          tone: role === 'oracle' ? 'danger' : 'warning'
        });
        if (!ok) return;
      }
      await run(plan, 'stop', `${LOCAL_ROLE_LABEL[role]} parado.`);
    },
    [readStatus, run]
  );

  return { progress, startAll, stopAll, startRole, stopRole };
}

export type LocalWinthorActions = ReturnType<typeof useLocalWinthorActions>;
