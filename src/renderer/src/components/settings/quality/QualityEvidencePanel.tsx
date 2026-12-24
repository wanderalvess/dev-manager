import React from 'react';
import { Camera } from 'lucide-react';
import type { AppSettings } from '../../../../../shared/types';
import { AFTER_CAPTURE_OPTIONS } from '../../../utils/evidenceAfterCapture';

interface QualityEvidencePanelProps {
  settings: AppSettings;
  setSettings: React.Dispatch<React.SetStateAction<AppSettings>>;
}

type AfterCapture = NonNullable<AppSettings['evidenceAfterCapture']>;

const OPTIONS = AFTER_CAPTURE_OPTIONS;

/** Comportamento da tela de Evidências logo depois de um print. */
export const QualityEvidencePanel: React.FC<QualityEvidencePanelProps> = ({ settings, setSettings }) => {
  const value: AfterCapture = settings.evidenceAfterCapture ?? 'ask';
  const current = OPTIONS.find((o) => o.value === value) ?? OPTIONS[0];

  return (
    <div id="field-evidenceAfterCapture" className="cockpit-panel rounded-xl p-5 space-y-4 border border-border">
      <div className="flex items-center justify-between pb-1 border-b border-border/60">
        <h3 className="text-sm font-semibold text-foreground flex items-center gap-2">
          <Camera className="w-3.5 h-3.5 text-success" /> Evidências
        </h3>
        <span className="text-2xs text-muted-foreground font-mono">Print, API e SQL</span>
      </div>
      <div className="space-y-1.5 text-xs">
        <label htmlFor="evidence-after-capture" className="text-xs font-semibold text-foreground">
          Depois de um print ou vídeo, provar também com:
        </label>
        <select
          id="evidence-after-capture"
          value={value}
          onChange={(e) => setSettings((prev) => ({ ...prev, evidenceAfterCapture: e.target.value as AfterCapture }))}
          className="w-full bg-background border border-input rounded-[10px] px-3 py-2.5 text-sm focus:outline-hidden focus:ring-2 focus:ring-ring"
        >
          {OPTIONS.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>
        <p className="text-2xs text-muted-foreground">{current.hint}</p>
      </div>
      <div id="field-spikeDocument" className="space-y-3 text-xs border-t border-border/60 pt-4">
        <div>
          <h4 className="text-xs font-semibold text-foreground">Documento de Spike</h4>
          <p className="text-2xs text-muted-foreground">O logo e o texto do rodapé ficam só nesta máquina. Sem eles, o documento sai sem logo e com o rodapé "Gerado pelo Hub Manager".</p>
        </div>
        <div className="space-y-1.5">
          <label htmlFor="spike-logo-path" className="text-xs font-semibold text-foreground">Imagem do logo da capa (PNG ou JPG, até 1 MB)</label>
          <input
            id="spike-logo-path"
            value={settings.spikeLogoPath ?? ''}
            onChange={(e) => setSettings((prev) => ({ ...prev, spikeLogoPath: e.target.value }))}
            placeholder="C:\Users\voce\Pictures\logo.png"
            className="w-full bg-background border border-input rounded-[10px] px-3 py-2.5 text-sm font-mono focus:outline-hidden focus:ring-2 focus:ring-ring"
          />
        </div>
        <div className="space-y-1.5">
          <label htmlFor="spike-footer-text" className="text-xs font-semibold text-foreground">Texto do rodapé de cada página</label>
          <input
            id="spike-footer-text"
            value={settings.spikeFooterText ?? ''}
            maxLength={200}
            onChange={(e) => setSettings((prev) => ({ ...prev, spikeFooterText: e.target.value }))}
            placeholder="Este documento é propriedade da empresa. Todos os direitos reservados."
            className="w-full bg-background border border-input rounded-[10px] px-3 py-2.5 text-sm focus:outline-hidden focus:ring-2 focus:ring-ring"
          />
        </div>
      </div>
    </div>
  );
};
