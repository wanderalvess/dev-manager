import React from 'react';
import type { AppSettings, PiiMaskingSettings } from '../../../../../shared/types';
import { isPiiMaskingOn, type PiiMaskingScope } from '../../../../../shared/personalDataMasker';
import { Switch } from '../../ui/Switch';
import { SettingsCard } from '../SettingsCard';
import { SettingsRow } from '../SettingsControls';

interface PiiMaskingCardProps {
  settings: AppSettings;
  setSettings: React.Dispatch<React.SetStateAction<AppSettings>>;
}

const SCOPES: { key: PiiMaskingScope; title: string; detail: string }[] = [
  {
    key: 'ai',
    title: 'Enviado à IA',
    detail: 'Chat, Assistente e diagnóstico HTTP. Desligado, a resposta do cliente vai inteira ao provedor.'
  },
  {
    key: 'mcp',
    title: 'Devolvido ao agente (MCP)',
    detail: 'Consulta ao banco, valores de bind, payloads do QA e resposta HTTP. Desligado, o agente vê os dados reais.'
  },
  {
    key: 'storage',
    title: 'Gravado em histórico e evidência',
    detail: 'Cenários, rastreio de integração e evidências. Desligado, o antes e o depois mostram os dados reais.'
  }
];

/** Mascaramento de dados pessoais por destino. Ligado por padrão; o QA que precisa ver o antes e o depois desliga o que precisa. */
export const PiiMaskingCard: React.FC<PiiMaskingCardProps> = ({ settings, setSettings }) => {
  const setScope = (scope: PiiMaskingScope, on: boolean) =>
    setSettings((prev) => {
      const next: PiiMaskingSettings = { ...prev.piiMasking, [scope]: on };
      return { ...prev, piiMasking: next };
    });

  return (
    <SettingsCard
      id="field-piiMasking"
      title="Mascarar dados pessoais (LGPD)"
      description="CPF, CNPJ, e-mail e telefone viram [CPF], [CNPJ], [EMAIL] e [TELEFONE]; campos de pessoa vindos do banco viram [DADO PESSOAL]."
    >
      <div className="divide-y divide-border">
        {SCOPES.map(({ key, title, detail }) => {
          const on = isPiiMaskingOn(settings, key);
          const hint = on ? `Parar de mascarar: ${title}` : `Mascarar: ${title}`;
          return (
            <SettingsRow key={key} title={title} detail={detail}>
              <Switch checked={on} onChange={(next) => setScope(key, next)} label={hint} title={`${hint} (vale ao salvar)`} />
            </SettingsRow>
          );
        })}
      </div>
      <p className="border-t border-border pt-4 text-xs leading-relaxed text-muted-foreground">
        Reduz o risco, não anonimiza: um nome digitado em texto livre passa. Desligue só o destino em que precisa do dado real, em ambiente
        de teste.
      </p>
    </SettingsCard>
  );
};
