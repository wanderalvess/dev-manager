import React from 'react';
import { Plus } from 'lucide-react';
import type { TrackedProcessConfig, TrackedServiceConfig } from '../../../../../shared/types';
import { getAppPage } from '../../../utils/appPages';
import { Switch } from '../../ui/Switch';
import {
  SETTINGS_BUTTON_CLASS,
  SETTINGS_GHOST_BUTTON_CLASS,
  SETTINGS_INPUT_CLASS,
  SETTINGS_TEXT_INPUT_CLASS,
  SettingsCard,
  SettingsEmpty
} from '../SettingsCard';
import { SettingsRemoveButton } from '../SettingsControls';

const ROW = 'flex items-start gap-3 py-2.5';
const SWITCH_SLOT = 'flex h-9 shrink-0 items-center';

const ListActions: React.FC<{ addLabel: string; onAdd: () => void; onClear: () => void; canClear: boolean }> = ({ addLabel, onAdd, onClear, canClear }) => (
  <>
    {canClear && (
      <button type="button" onClick={onClear} className={`${SETTINGS_GHOST_BUTTON_CLASS} hover:text-danger`}>
        Limpar lista
      </button>
    )}
    <button type="button" onClick={onAdd} className={SETTINGS_BUTTON_CLASS}>
      <Plus className="w-3.5 h-3.5" aria-hidden="true" /> {addLabel}
    </button>
  </>
);

interface ServiceListProps {
  services: TrackedServiceConfig[];
  onAdd: () => void;
  onClear: () => void;
  onUpdate: (index: number, field: keyof TrackedServiceConfig, value: unknown) => void;
  onRemove: (index: number) => void;
}

/** Linha recém-adicionada: nasce em branco e recebe o foco. */
const isBlank = (row: { name: string; displayName: string }) => !row.name && !row.displayName;

/** Serviços Windows que o Hub acompanha e, se marcado, para na preparação. */
export const DebugServiceList: React.FC<ServiceListProps> = ({ services, onAdd, onClear, onUpdate, onRemove }) => {
  const enabled = services.filter((s) => s.enabled).length;
  return (
    <SettingsCard
      id="field-services"
      title="Serviços Windows"
      description={`${enabled} de ${services.length} ligados. ${getAppPage('env').label} acompanha os ligados; os marcados param na preparação.`}
      actions={<ListActions addLabel="Adicionar serviço" onAdd={onAdd} onClear={onClear} canClear={services.length > 0} />}
    >
      {services.length === 0 ? (
        <SettingsEmpty>Nenhum serviço na lista. Adicione o que costuma prender a porta do Karaf ou o banco local.</SettingsEmpty>
      ) : (
        <ul className="divide-y divide-border border-t border-border">
          {services.map((srv, index) => (
            <li key={index} className={`${ROW} ${srv.enabled ? '' : 'opacity-60'}`}>
              <span className={SWITCH_SLOT}>
                <Switch
                  size="sm"
                  checked={srv.enabled}
                  onChange={(v) => onUpdate(index, 'enabled', v)}
                  label={`Usar o serviço ${srv.displayName || srv.name} na preparação`}
                />
              </span>
              <div className="grid min-w-0 flex-1 grid-cols-1 @2xl:grid-cols-[1fr_1fr_auto] gap-2 @2xl:gap-3">
                <input
                  aria-label="Nome do serviço no Windows"
                  autoFocus={isBlank(srv)}
                  value={srv.name}
                  onChange={(e) => onUpdate(index, 'name', e.target.value)}
                  className={SETTINGS_INPUT_CLASS}
                  placeholder="No Windows, ex: OracleServiceXE"
                />
                <input
                  aria-label="Nome mostrado no Hub"
                  value={srv.displayName}
                  onChange={(e) => onUpdate(index, 'displayName', e.target.value)}
                  className={SETTINGS_TEXT_INPUT_CLASS}
                  placeholder="No Hub, ex: Oracle local"
                />
                <label className="flex h-9 items-center gap-2 text-[13px] text-foreground whitespace-nowrap cursor-pointer">
                  <input
                    type="checkbox"
                    checked={srv.autoStop ?? true}
                    onChange={(e) => onUpdate(index, 'autoStop', e.target.checked)}
                    className="h-4 w-4 accent-primary"
                  />
                  Parar na preparação
                </label>
              </div>
              <SettingsRemoveButton label={`Remover o serviço ${srv.displayName || srv.name || index + 1}`} onClick={() => onRemove(index)} />
            </li>
          ))}
        </ul>
      )}
    </SettingsCard>
  );
};

interface ProcessListProps {
  processes: TrackedProcessConfig[];
  onAdd: () => void;
  onClear: () => void;
  onUpdate: (index: number, field: keyof TrackedProcessConfig, value: unknown) => void;
  onRemove: (index: number) => void;
}

/** Processos encerrados para liberar portas e arquivos antes do debug. */
export const DebugProcessList: React.FC<ProcessListProps> = ({ processes, onAdd, onClear, onUpdate, onRemove }) => (
  <SettingsCard
    id="field-processes"
    title="Processos para encerrar"
    description="Fechados na preparação, para liberar portas e arquivos."
    actions={<ListActions addLabel="Adicionar processo" onAdd={onAdd} onClear={onClear} canClear={processes.length > 0} />}
  >
    {processes.length === 0 ? (
      <SettingsEmpty>Nenhum processo na lista. Adicione o .exe que costuma ocupar a porta do Karaf ou do portal.</SettingsEmpty>
    ) : (
      <ul className="divide-y divide-border border-t border-border">
        {processes.map((proc, index) => (
          <li key={index} className={`${ROW} ${proc.enabled ? '' : 'opacity-60'}`}>
            <span className={SWITCH_SLOT}>
              <Switch
                size="sm"
                checked={proc.enabled}
                onChange={(v) => onUpdate(index, 'enabled', v)}
                label={`Encerrar ${proc.displayName || proc.name} na preparação`}
              />
            </span>
            <div className="grid min-w-0 flex-1 grid-cols-1 @md:grid-cols-2 gap-2">
              <input
                aria-label="Nome do executável (.exe)"
                autoFocus={isBlank(proc)}
                value={proc.name}
                onChange={(e) => onUpdate(index, 'name', e.target.value)}
                className={SETTINGS_INPUT_CLASS}
                placeholder="Ex: java.exe"
              />
              <input
                aria-label="Nome mostrado no Hub"
                value={proc.displayName}
                onChange={(e) => onUpdate(index, 'displayName', e.target.value)}
                className={SETTINGS_TEXT_INPUT_CLASS}
                placeholder="Ex: Java do Karaf"
              />
            </div>
            <SettingsRemoveButton label={`Remover o processo ${proc.displayName || proc.name || index + 1}`} onClick={() => onRemove(index)} />
          </li>
        ))}
      </ul>
    )}
  </SettingsCard>
);
