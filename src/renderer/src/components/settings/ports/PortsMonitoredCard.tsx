import React from 'react';
import { Plus } from 'lucide-react';
import { MonitoredPortConfig } from '../../../../../shared/types';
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
import { PortsQuickPresets } from './PortsQuickPresets';

interface PortsMonitoredCardProps {
  ports: MonitoredPortConfig[];
  onReset: () => void;
  onAddPort: (port?: number, label?: string) => void;
  onUpdatePort: (index: number, field: keyof MonitoredPortConfig, value: any) => void;
  onRemovePort: (index: number) => void;
}

/** Portas que Ambiente Dev mostra como livres ou ocupadas (e por qual processo). */
export const PortsMonitoredCard: React.FC<PortsMonitoredCardProps> = ({ ports, onReset, onAddPort, onUpdatePort, onRemovePort }) => (
  <SettingsCard
    id="field-ports"
    title="Portas vigiadas"
    description={`${getAppPage('env').label} mostra se cada uma está livre ou ocupada, e por qual processo.`}
    actions={
      <>
        <button type="button" onClick={onReset} className={SETTINGS_GHOST_BUTTON_CLASS}>
          Restaurar padrão
        </button>
        <button type="button" onClick={() => onAddPort()} className={SETTINGS_BUTTON_CLASS}>
          <Plus className="w-3.5 h-3.5" aria-hidden="true" /> Adicionar porta
        </button>
      </>
    }
  >
    {ports.length === 0 ? (
      <SettingsEmpty>Nenhuma porta vigiada. Use os atalhos abaixo ou adicione a porta que quer acompanhar.</SettingsEmpty>
    ) : (
      <ul className="divide-y divide-border border-t border-border">
        {ports.map((portCfg, index) => (
          <li key={index} className={`flex items-center gap-3 py-2.5 ${portCfg.enabled ? '' : 'opacity-60'}`}>
            <Switch
              size="sm"
              checked={portCfg.enabled}
              onChange={(v) => onUpdatePort(index, 'enabled', v)}
              label={`Vigiar a porta ${portCfg.port || index + 1}`}
            />
            {/* A largura fica em volta: a classe do input já traz w-full, que venceria um w-20 nele */}
            <div className="w-20 shrink-0">
              <input
                aria-label={portCfg.label ? `Porta do serviço ${portCfg.label}` : `Porta monitorada ${index + 1}`}
                type="number"
                autoFocus={!portCfg.port && !portCfg.label}
                value={portCfg.port || ''}
                onChange={(e) => onUpdatePort(index, 'port', e.target.value)}
                className={SETTINGS_INPUT_CLASS}
                placeholder="8889"
              />
            </div>
            <div className="min-w-0 flex-1">
              <input
                aria-label={portCfg.port ? `Descrição da porta ${portCfg.port}` : `Descrição da porta monitorada ${index + 1}`}
                value={portCfg.label}
                onChange={(e) => onUpdatePort(index, 'label', e.target.value)}
                className={SETTINGS_TEXT_INPUT_CLASS}
                placeholder="Ex: Portal web, banco de dados"
              />
            </div>
            <SettingsRemoveButton label={`Tirar a porta ${portCfg.port || index + 1} da lista`} onClick={() => onRemovePort(index)} />
          </li>
        ))}
      </ul>
    )}

    <PortsQuickPresets ports={ports} onAddPort={onAddPort} />
  </SettingsCard>
);
