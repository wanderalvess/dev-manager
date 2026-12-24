import { useEffect, useRef, useState } from 'react';
import { catalogRepoFor } from '../../../../shared/infrVersionManifest';
import type { Routine801CatalogResponse, Routine801Feature, Routine801InstallRequest, Routine801InstallResult } from '../../../../shared/types';
import type { Routine801PlanResult, Routine801VerifyResult } from '../../../../shared/routine801Plan';

export type Routine801Via = 'api' | 'karaf_cli';

export type Routine801Flow =
  | { phase: 'planning'; requested: Routine801Feature[] }
  | { phase: 'review'; requested: Routine801Feature[]; plan: Routine801PlanResult }
  | { phase: 'installing' | 'verifying'; requested: Routine801Feature[]; plan: Routine801PlanResult }
  | { phase: 'done'; requested: Routine801Feature[]; plan: Routine801PlanResult; result: Routine801InstallResult; verify: Routine801VerifyResult | null }
  | { phase: 'failed'; requested: Routine801Feature[]; message: string };

interface Params {
  /** Atualizações e instalações juntas, para achar o repositório de cada versão. */
  catalog: Routine801CatalogResponse;
  serverUrl: string;
  /** Chamado depois de instalar, deu certo ou não: a lista pode ter mudado. */
  onFinished: () => void;
}

const errorText = (err: unknown) => (err as Error)?.message || 'erro desconhecido';
const planKey = (f: Routine801Feature) => `${f.nome}@${f.versao}`;
const planOf = (requested: Routine801Feature[], serverUrl: string) =>
  window.electronAPI.routine801Plan({ items: requested.map(({ nome, versao }) => ({ nome, versao })), serverUrl });

/** Do plano de dependências à conferência do que ficou instalado. Quem instala é o mesmo canal da 801 de sempre. */
export function useRoutine801Install({ catalog, serverUrl, onFinished }: Params) {
  const [via, setVia] = useState<Routine801Via>('api');
  const [flow, setFlow] = useState<Routine801Flow | null>(null);
  const [checks, setChecks] = useState<Record<string, Routine801PlanResult | { error: string }>>({});
  const [checkingKey, setCheckingKey] = useState<string | null>(null);
  // Fechar enquanto o plano é montado descarta a resposta
  const run = useRef(0);

  // O que foi conferido vale só para o WTA consultado
  const currentUrl = useRef(serverUrl);
  currentUrl.current = serverUrl;
  useEffect(() => setChecks({}), [serverUrl]);

  /**
   * O console do Karaf registra o repositório antes de instalar, e o catálogo tem um por versão: vai só o da versão
   * pedida, porque procurar pelo nome traria o de outra. A API recebe o item como o catálogo o devolveu.
   */
  const send = (features: Routine801Feature[], executeVia: Routine801Via, action: Routine801InstallRequest['action'] = 'install') =>
    window.electronAPI.routine801InstallFeatures({
      funcionalidades: executeVia === 'api' ? features : features.map((f) => ({ ...f, featureMavenUrl: catalogRepoFor(f.nome, f.versao, catalog) ?? f.featureMavenUrl })),
      repositorios: [],
      action,
      executeVia,
      serverUrl
    });

  const start = async (requested: Routine801Feature[]) => {
    if (requested.length === 0) return;
    const mine = ++run.current;
    setFlow({ phase: 'planning', requested });
    try {
      const plan = await planOf(requested, serverUrl);
      if (mine === run.current) setFlow({ phase: 'review', requested, plan });
    } catch (err) {
      if (mine === run.current) setFlow({ phase: 'failed', requested, message: errorText(err) });
    }
  };

  /** Só confere as dependências de uma versão, para mostrar no detalhe. */
  const check = async (feature: Routine801Feature) => {
    const key = planKey(feature);
    setCheckingKey(key);
    try {
      const plan = await planOf([feature], serverUrl);
      if (currentUrl.current === serverUrl) setChecks((prev) => ({ ...prev, [key]: plan }));
    } catch (err) {
      if (currentUrl.current === serverUrl) setChecks((prev) => ({ ...prev, [key]: { error: errorText(err) } }));
    } finally {
      setCheckingKey((now) => (now === key ? null : now));
    }
  };

  const confirm = async () => {
    if (flow?.phase !== 'review' || flow.plan.conflicts.length > 0) return;
    const { requested, plan } = flow;
    setFlow({ phase: 'installing', requested, plan });
    let result: Routine801InstallResult;
    try {
      result = await send(plan.items.map((i) => i.feature), via);
    } catch (err) {
      result = { success: false, output: errorText(err), installedCount: 0, failedCount: plan.items.length };
    }
    // Mesmo com falha: num lote pelo console, parte pode ter entrado
    setFlow({ phase: 'verifying', requested, plan });
    const verify = await window.electronAPI
      .routine801Verify({ items: plan.items.map(({ feature }) => ({ nome: feature.nome, versao: feature.versao })), serverUrl, brokenBefore: plan.brokenBundles })
      .catch(() => null);
    setFlow({ phase: 'done', requested, plan, result, verify });
    setChecks({});
    onFinished();
  };

  /** Registra o repositório Maven no Karaf sem instalar nada (só existe pelo console). */
  const registerOnly = (feature: Routine801Feature) => send([feature], 'karaf_cli', 'repo_add_only');

  /** Versão digitada à mão, fora do catálogo: sem plano, porque a 801 não diz de onde ela vem. */
  const installTyped = (feature: Routine801Feature, action: 'install' | 'repo_add_only') =>
    send([feature], action === 'repo_add_only' ? 'karaf_cli' : via, action);

  const close = () => {
    run.current++;
    setFlow(null);
  };

  const busy = flow?.phase === 'installing' || flow?.phase === 'verifying';
  return { via, setVia, flow, start, confirm, close, busy, check, checkingKey, checkOf: (f: Routine801Feature) => checks[planKey(f)], isChecking: (f: Routine801Feature) => checkingKey === planKey(f), registerOnly, installTyped };
}

export type Routine801InstallState = ReturnType<typeof useRoutine801Install>;
