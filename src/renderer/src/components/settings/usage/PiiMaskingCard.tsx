import React from 'react';
import { EyeOff } from 'lucide-react';
import type { AppSettings, PiiMaskingSettings } from '../../../../../shared/types';
import { isPiiMaskingOn, type PiiMaskingScope } from '../../../../../shared/personalDataMasker';
import { AppliesNowTag } from '../AppliesNowTag';
import { Switch } from '../../ui/Switch';

interface PiiMaskingCardProps {
  settings: AppSettings;
  setSettings: React.Dispatch<React.SetStateAction<AppSettings>>;
}

const SCOPES: { key: PiiMaskingScope; title: string; detail: string }[] = [
  {
    key: 'ai',
    title: 'Enviado à IA',
    detail: 'Chat, Assistente e diagnóstico HTTP. Desligado, a resposta do cliente vai inteira ao provedor de IA.'
  },
  {
    key: 'mcp',
    title: 'Devolvido ao agente (MCP)',
    detail: 'Consulta ao banco, Statement Tracer (valores de bind), payloads do QA e resposta HTTP. Desligado, o agente vê os dados reais.'
  },
  {
    key: 'storage',
    title: 'Gravado em histórico e evidência',
    detail: 'Histórico de cenários, rastreio de integração e evidências. Desligado, o antes e o depois mostram CPF, e-mail e telefone reais.'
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
    <div className="cockpit-panel rounded-xl p-5 space-y-4 border border-border" id="field-piiMasking">
      <div className="pb-3 border-b border-border/60">
        <h3 className="text-sm font-semibold text-foreground flex items-center gap-2">
          <EyeOff className="w-4 h-4 text-info" /> Mascarar dados pessoais (LGPD)
        </h3>
        <p className="text-xs text-muted-foreground mt-0.5 max-w-3xl">
          CPF, CNPJ, e-mail e telefone viram [CPF], [CNPJ], [EMAIL] e [TELEFONE]; no MCP e na consulta ao banco, campos de
          pessoa (nome, endereço, CGCENT, EMAIL...) viram [DADO PESSOAL]. É redução de risco, não anonimização: um nome
          digitado em texto livre passa. Desligue só o destino em que você precisa ver o dado real, em ambiente de teste.
        </p>
      </div>

      <div className="space-y-3">
        {SCOPES.map(({ key, title, detail }) => {
          const on = isPiiMaskingOn(settings, key);
          const hint = on ? `Parar de mascarar: ${title}` : `Mascarar: ${title}`;
          return (
            <div key={key} className="flex items-start justify-between gap-4">
              <div className="max-w-2xl">
                <p className="text-xs font-semibold text-foreground">{title}</p>
                <p className="text-2xs text-muted-foreground">{detail}</p>
              </div>
              <Switch checked={on} onChange={(next) => setScope(key, next)} label={hint} title={`${hint} (vale ao salvar)`} />
            </div>
          );
        })}
      </div>

      <div className="flex items-center justify-between gap-3 pt-3 border-t border-border/60">
        <p className="text-2xs text-muted-foreground">A mudança vale ao salvar as configurações.</p>
        <AppliesNowTag />
      </div>
    </div>
  );
};
