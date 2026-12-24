import React, { useEffect, useMemo, useState } from 'react';
import { RefreshCw, Search, Settings2, Terminal } from 'lucide-react';
import type { Routine801CatalogResponse, Routine801Feature } from '../../../../shared/types';
import type { Routine801List } from '../../../../shared/routine801Services';
import { useRoutine801Console } from '../../hooks/routine801/useRoutine801Console';
import { useRoutine801Install } from '../../hooks/routine801/useRoutine801Install';
import { useRoutine801Services } from '../../hooks/routine801/useRoutine801Services';
import { buildDirectInstallFeature, type Routine801DirectType } from '../../utils/routine801ModalUtils';
import { ipcErrorText } from '../../utils/ipcErrorText';
import { AREA_GRID, FIELD_CLASS, FOOTER_CLASS, Note, PANEL_CLASS, PRIMARY_CLASS, SECONDARY_CLASS, Segmented, TOOLBAR_CLASS } from '../routines/areaUi';
import { showToast } from '../ToastHost';
import { requestConfirm } from '../ui/confirmService';
import { Routine801ConfigPanel } from './Routine801ConfigPanel';
import { Routine801Console } from './Routine801Console';
import { Routine801Detail } from './Routine801Detail';
import { Routine801DirectInstallModal } from './Routine801DirectInstallModal';
import { Routine801ListView } from './Routine801List';
import { Routine801PlanModal } from './Routine801PlanModal';

interface Routine801AreaProps {
  /** Só consulta o WTA quando a área é aberta pela primeira vez. */
  open: boolean;
  /** WTA certo, sem usar o servidor nem o Karaf das Configurações, que podem ser de outro ambiente. */
  target?: { serverUrl: string; search: string };
  /** Muda quando as Configurações são salvas: o endereço do WTA pode ter mudado. */
  settingsVersion?: number;
  onCountChange?: (updates: number | undefined) => void;
  /** Instalação em andamento: fechar a janela perderia o resultado. */
  onBusyChange?: (busy: boolean) => void;
}

const withCount = (label: string, n: number | undefined) => (n === undefined ? label : `${label} (${n})`);

/** Serviços do Karaf que a rotina 801 lista: versões, dependências e atualização. */
export const Routine801Area: React.FC<Routine801AreaProps> = ({ open, target, settingsVersion, onCountChange, onBusyChange }) => {
  const services = useRoutine801Services(open, target);
  const log = useRoutine801Console();
  const { catalog } = services;
  const { updatesCatalog, installsCatalog, isLoading, errorBanner, activeUrl, address, syncAddress } = catalog;
  const merged = useMemo<Routine801CatalogResponse>(
    () => ({
      repositorios: [...updatesCatalog.repositorios, ...installsCatalog.repositorios],
      funcionalidades: [...updatesCatalog.funcionalidades, ...installsCatalog.funcionalidades]
    }),
    [updatesCatalog, installsCatalog]
  );
  const install = useRoutine801Install({ catalog: merged, serverUrl: activeUrl, onFinished: () => void services.refresh() });
  const [direct, setDirect] = useState<{ nome: string; versao: string; tipo: Routine801DirectType; action: 'install' | 'repo_add_only' } | null>(null);
  const [running, setRunning] = useState(false);
  const busy = install.busy || running;

  // Consulta ao abrir e quando o endereço muda nas Configurações; com um plano ou formulário aberto, o destino não troca
  const locked = busy || !!install.flow || !!direct;
  useEffect(() => {
    if (open && !locked) void syncAddress();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, locked, settingsVersion]);

  const loaded = catalog.hasData && !isLoading;
  const updatesCount = loaded ? services.counts.updates : undefined;
  useEffect(() => onCountChange?.(updatesCount), [updatesCount, onCountChange]);
  useEffect(() => onBusyChange?.(busy), [busy, onBusyChange]);

  // Ações fora do plano (registrar repositório, versão digitada) contam o resultado no console e num aviso
  const runLoose = async (action: () => ReturnType<typeof install.registerOnly>, done: string) => {
    setRunning(true);
    log.setIsConsoleExpanded(true);
    try {
      const res = await action();
      if (res.success) showToast(done);
      else catalog.setErrorBanner(res.output);
      return res.success;
    } catch (err) {
      catalog.setErrorBanner(ipcErrorText(err));
      return false;
    } finally {
      setRunning(false);
    }
  };

  const register = async (feature: Routine801Feature) => {
    const ok = await requestConfirm({
      title: 'Registrar o repositório no Karaf?',
      message: `O Karaf das Configurações passa a conhecer ${feature.nome} ${feature.versao}. Nada é instalado.`,
      confirmLabel: 'Registrar',
      tone: 'primary'
    });
    if (ok) await runLoose(() => install.registerOnly(feature), 'Repositório registrado.');
  };

  const installDirect = async () => {
    if (!direct) return;
    if (!direct.nome.trim() || !direct.versao.trim()) {
      showToast('Informe o nome e a versão do serviço.', 'error');
      return;
    }
    const feature = buildDirectInstallFeature(direct.nome, direct.versao, direct.tipo);
    const { action } = direct;
    const installing = action === 'install';
    const destination = install.via === 'api' ? `${activeUrl}, pela API do WTA` : 'Karaf das Configurações, pelo console';
    const ok = await requestConfirm({
      title: installing ? `Instalar ${feature.nome} ${feature.versao}?` : `Registrar o repositório de ${feature.nome} ${feature.versao}?`,
      message: installing
        ? `Destino: ${destination}. Versão digitada à mão: o Hub não confere as dependências nem desfaz a instalação.`
        : 'O repositório é registrado no Karaf das Configurações. Nada é instalado.',
      confirmLabel: installing ? 'Instalar' : 'Registrar',
      tone: 'warning'
    });
    // Cancelar volta ao formulário preenchido
    if (!ok) return;
    setDirect(null);
    if (await runLoose(() => install.installTyped(feature, action), installing ? 'Pedido aceito. Confira a versão na lista.' : 'Repositório registrado.')) await services.refresh();
  };

  const lists: { id: Routine801List; label: string }[] = [
    { id: 'updates', label: withCount('Para atualizar', updatesCount) },
    { id: 'current', label: withCount('Em dia', services.counts.current) },
    { id: 'available', label: withCount('Disponíveis', loaded ? services.counts.available : undefined) }
  ];
  const chosen = services.chosen.length;
  const selectedVersion = services.selected && services.versionOf(services.selected);

  return (
    <div className="flex-1 min-h-0 flex flex-col gap-3">
      {!target && address.isException && (
        <Note tone="warning">
          <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
            <span>
              Esta aba usa o WTA <strong className="font-mono">{activeUrl}</strong>. O das Configurações é <span className="font-mono">{address.defaultUrl}</span>.
            </span>
            <button type="button" onClick={() => void catalog.saveAddress('')} disabled={busy} className="shrink-0 underline cursor-pointer disabled:opacity-50">Voltar ao padrão</button>
          </div>
        </Note>
      )}
      {errorBanner && (
        <Note tone="danger" role="alert">
          <div className="flex items-start justify-between gap-3">
            <span>{errorBanner}</span>
            <button type="button" onClick={() => catalog.setErrorBanner(null)} className="shrink-0 underline cursor-pointer">Dispensar</button>
          </div>
        </Note>
      )}
      <div className={AREA_GRID}>
        <section className={PANEL_CLASS} aria-label="Serviços da 801" data-tour="servicos-801">
          <div className={TOOLBAR_CLASS}>
            <div className="relative flex-1 min-w-48">
              <Search className="w-4 h-4 text-muted-foreground absolute left-3 top-2.5" />
              <input
                type="search"
                value={services.search}
                onChange={(e) => services.setSearch(e.target.value)}
                aria-label="Buscar serviço"
                title="Busca por serviço, rotina ou descrição"
                placeholder="Serviço ou rotina"
                className={`${FIELD_CLASS} w-full pl-9`}
              />
            </div>
            <Segmented label="Lista de serviços" value={services.list} options={lists} onChange={services.setList} disabled={busy} />
            <select
              aria-label="Canal"
              value={services.onlyReleased ? 'released' : 'all'}
              disabled={services.list === 'current'}
              onChange={(e) => services.setOnlyReleased(e.target.value === 'released')}
              className={`${FIELD_CLASS} px-2 disabled:opacity-50`}
            >
              <option value="all">Qualquer canal</option>
              <option value="released">Só com versão liberada</option>
            </select>
            <button type="button" onClick={() => void services.refresh()} disabled={isLoading || busy} className={SECONDARY_CLASS}>
              <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin' : ''}`} /> Reconsultar
            </button>
            {!target && (
              <button type="button" onClick={catalog.draftUrl === null ? catalog.openConfig : catalog.closeConfig} disabled={busy} aria-expanded={catalog.draftUrl !== null} className={SECONDARY_CLASS} title={`WTA: ${activeUrl}`} aria-label="Endereço do WTA">
                <Settings2 className="w-4 h-4" />
              </button>
            )}
          </div>
          {catalog.draftUrl !== null && !target && (
            <Routine801ConfigPanel
              draftUrl={catalog.draftUrl}
              defaultUrl={address.defaultUrl}
              isTesting={catalog.isTestingConnection}
              testResult={catalog.testResult}
              onChangeUrl={catalog.setDraftUrl}
              onTest={() => void catalog.testDraft()}
              onSave={() => void catalog.saveAddress(catalog.draftUrl ?? '')}
              onCancel={catalog.closeConfig}
            />
          )}
          <Routine801ListView services={services} disabled={busy} />
          {log.isConsoleExpanded && (
            <Routine801Console
              isExecuting={busy}
              executingTargetName=""
              consoleLogs={log.consoleLogs}
              displayedLogs={log.displayedLogs}
              logFilter={log.logFilter}
              onChangeFilter={log.setLogFilter}
              onClear={() => log.setConsoleLogs([])}
              onCollapse={() => log.setIsConsoleExpanded(false)}
            />
          )}
          <div className={FOOTER_CLASS}>
            {chosen > 0 ? (
              <>
                <span><strong>{chosen}</strong> marcado(s)</span>
                <button type="button" onClick={services.clearMarked} className="text-xs text-muted-foreground underline cursor-pointer">Limpar</button>
              </>
            ) : (
              <span className="text-muted-foreground">Marque um ou mais serviços para {services.list === 'available' ? 'instalar' : 'atualizar'} juntos</span>
            )}
            <span className="ml-auto flex flex-wrap items-center gap-2">
              <button type="button" onClick={() => log.setIsConsoleExpanded(!log.isConsoleExpanded)} aria-expanded={log.isConsoleExpanded} className={SECONDARY_CLASS}>
                <Terminal className="w-3.5 h-3.5" /> Log
              </button>
              <button type="button" onClick={() => setDirect({ nome: '', versao: '', tipo: 'SERVICO', action: 'install' })} disabled={busy} className={SECONDARY_CLASS} title="Instalar um serviço ou uma versão que não está na lista">
                Versão fora da lista
              </button>
              <button type="button" onClick={() => void install.start(services.chosen)} disabled={chosen === 0 || busy} className={PRIMARY_CLASS}>
                {services.list === 'available' ? 'Instalar' : 'Atualizar'} {chosen > 0 && chosen}
              </button>
            </span>
          </div>
        </section>
        <aside className={PANEL_CLASS} aria-label="Serviço escolhido">
          <Routine801Detail services={services} install={install} catalog={merged} apiOnly={Boolean(target)} onRegister={() => selectedVersion && void register(selectedVersion)} />
        </aside>
      </div>

      {install.flow && (
        <Routine801PlanModal
          key={install.flow.requested.map((f) => `${f.nome}@${f.versao}`).join()}
          install={install}
          serverUrl={activeUrl}
          lastLog={log.consoleLogs[log.consoleLogs.length - 1]?.trim()}
        />
      )}
      {direct && (
        <Routine801DirectInstallModal
          {...direct}
          via={install.via}
          serverUrl={activeUrl}
          apiOnly={Boolean(target)}
          onChangeNome={(nome) => setDirect({ ...direct, nome })}
          onChangeVersao={(versao) => setDirect({ ...direct, versao })}
          onChangeTipo={(tipo) => setDirect({ ...direct, tipo })}
          onChangeAction={(action) => setDirect({ ...direct, action })}
          onCancel={() => setDirect(null)}
          onExecute={() => void installDirect()}
        />
      )}
    </div>
  );
};
