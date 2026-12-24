import React from 'react';
import { shortInstallId } from '../../../utils/usageViewUtils';
import { AppliesNowTag } from '../AppliesNowTag';
import { SETTINGS_BUTTON_CLASS, SettingsCard } from '../SettingsCard';
import { Switch } from '../../ui/Switch';

interface UsageControlsPanelProps {
  enabled: boolean;
  onToggle: (enabled: boolean) => void;
  installId: string;
  hasHistory: boolean;
  onClear: () => void;
}

const COUNTED = [
  'Quantas vezes cada automação rodou (deploy, backup, testes…)',
  'Quanto tempo levou e se deu certo ou falhou',
  'Se veio da interface, da API REST ou de uma IA via MCP'
];

const NEVER_COUNTED = [
  'SQL, nomes de banco, schema ou tabela',
  'Caminhos de pastas e arquivos',
  'Perguntas e respostas do Assistente IA',
  'Senhas, tokens, nome ou e-mail'
];

const ItemList: React.FC<{ title: string; items: string[] }> = ({ title, items }) => (
  <div className="min-w-0">
    <h4 className="mb-1 text-[13px] font-semibold text-foreground">{title}</h4>
    <ul className="space-y-1 pl-4 list-disc text-xs leading-relaxed text-muted-foreground">
      {items.map((item) => (
        <li key={item}>{item}</li>
      ))}
    </ul>
  </div>
);

/** Aviso do que é contado, interruptor e apagar histórico. O interruptor é uma configuração normal: vale ao salvar. */
export const UsageControlsPanel: React.FC<UsageControlsPanelProps> = ({ enabled, onToggle, installId, hasHistory, onClear }) => {
  const hint = enabled ? 'Desligar a contagem de uso' : 'Ligar a contagem de uso';
  return (
    <SettingsCard
      id="field-usageMetricsEnabled"
      title="Contagem de uso"
      description={
        enabled ? 'Mostra quanto tempo o Hub economiza e o que vale melhorar.' : 'Contagem desligada: nada é registrado.'
      }
      actions={<Switch checked={enabled} onChange={onToggle} label={hint} title={`${hint} (vale ao salvar)`} />}
    >
      <div className="grid grid-cols-1 @md:grid-cols-2 gap-x-5 gap-y-4">
        <ItemList title="O que é contado" items={COUNTED} />
        <ItemList title="O que nunca é contado" items={NEVER_COUNTED} />
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-4">
        <p className="min-w-0 flex-1 basis-44 text-xs text-muted-foreground">
          Identificação desta instalação, aleatória:{' '}
          <span className="font-mono text-foreground" title={installId}>
            {shortInstallId(installId)}
          </span>
        </p>
        <div className="flex items-center gap-2">
          <AppliesNowTag />
          <button type="button" onClick={onClear} disabled={!hasHistory} className={`${SETTINGS_BUTTON_CLASS} hover:text-danger`}>
            Apagar histórico
          </button>
        </div>
      </div>
    </SettingsCard>
  );
};
