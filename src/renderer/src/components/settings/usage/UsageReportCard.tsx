import React, { useCallback, useEffect, useState } from 'react';
import { Download, Eye, EyeOff, FolderOutput, Send } from 'lucide-react';
import type { AppSettings, UsageReportSettings, UsageReportStatus } from '../../../../../shared/types';
import { downloadBlob } from '../../../utils/databaseExportUtils';
import { portalStatusLines, reportKeyPlaceholder, sharedStatusLines } from '../../../utils/usageReportView';
import { SETTINGS_GHOST_BUTTON_CLASS, SETTINGS_INPUT_CLASS } from '../SettingsCard';
import { showToast } from '../../ToastHost';
import { Switch } from '../../ui/Switch';
import { SECTION_TITLE_CLASS } from '../../ui/PageHeader';
import { UsageReportPreviewModal } from './UsageReportPreviewModal';

interface UsageReportCardProps {
  settings: AppSettings;
  setSettings: React.Dispatch<React.SetStateAction<AppSettings>>;
}

/**
 * Uso → Enviar métricas (issue #14): API do Portal Tech e/ou JSON numa pasta compartilhada. Os dois caminhos levam o
 * mesmo relatório, ficam desligados até a pessoa configurar e mostram o que seria enviado antes de qualquer envio.
 * O envio usa o que está SALVO: por isso os botões pedem para salvar as configurações antes.
 */
export const UsageReportCard: React.FC<UsageReportCardProps> = ({ settings, setSettings }) => {
  const cfg = settings.usageReport ?? {};
  const [status, setStatus] = useState<UsageReportStatus | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [showKey, setShowKey] = useState(false);
  const [busy, setBusy] = useState(false);

  const update = (patch: Partial<UsageReportSettings>) => setSettings((prev) => ({ ...prev, usageReport: { ...prev.usageReport, ...patch } }));

  const reload = useCallback(async () => {
    try {
      setStatus(await window.electronAPI.getUsageReportStatus());
    } catch {
      setStatus(null);
    }
  }, []);

  useEffect(() => {
    void reload();
  }, [reload]);

  const run = async (action: () => Promise<{ success: boolean; message: string }>) => {
    setBusy(true);
    try {
      const r = await action();
      showToast(r.message, r.success ? 'success' : 'error');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Não foi possível concluir.', 'error');
    } finally {
      setBusy(false);
      await reload();
    }
  };

  const withExport = async (handle: (e: { filename: string; content: string }) => void) => {
    try {
      handle(await window.electronAPI.getUsageReportExport());
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Não foi possível gerar o relatório.', 'error');
    }
  };

  const portalLines = portalStatusLines(status);
  const sharedLines = sharedStatusLines(status);

  return (
    <section id="field-usageReport" aria-labelledby="settings-usage-report" className="rounded-xl border border-border bg-card p-5 space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="max-w-2xl">
          <h3 id="settings-usage-report" className={SECTION_TITLE_CLASS}>
            Enviar métricas à equipe
          </h3>
          <p className="text-xs text-muted-foreground">
            Os dois caminhos levam o mesmo relatório (só contadores e durações, sem SQL, caminhos, prompts nem credenciais) e ficam desligados até
            você configurar. Nada é enviado com a contagem de uso desligada. Salve as configurações antes de enviar.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button type="button" className={SETTINGS_GHOST_BUTTON_CLASS} onClick={() => void withExport((e) => setPreview(e.content))}>
            <Eye size={14} /> Ver o que será enviado
          </button>
          <button type="button" className={SETTINGS_GHOST_BUTTON_CLASS} onClick={() => void withExport((e) => downloadBlob(e.content, e.filename, 'application/json'))}>
            <Download size={14} /> Exportar JSON
          </button>
        </div>
      </div>

      <div className="space-y-3 rounded-lg border border-border/70 p-4">
        <div className="flex items-center justify-between gap-3">
          <span className="text-xs font-semibold text-foreground">API do Portal Tech (envio diário e ao abrir o app)</span>
          <Switch checked={cfg.portalEnabled === true} onChange={(portalEnabled) => update({ portalEnabled })} label="Enviar ao Portal Tech" />
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <label className="space-y-1 text-xs text-muted-foreground">
            URL do Portal
            <input className={SETTINGS_INPUT_CLASS} placeholder="https://portal-da-equipe" value={cfg.portalUrl ?? ''} onChange={(e) => update({ portalUrl: e.target.value })} />
          </label>
          <label className="space-y-1 text-xs text-muted-foreground">
            Chave de API
            <div className="flex gap-2">
              <input
                className={SETTINGS_INPUT_CLASS}
                type={showKey ? 'text' : 'password'}
                autoComplete="off"
                placeholder={reportKeyPlaceholder(Boolean(settings.hasUsageReportKey))}
                value={cfg.portalApiKey ?? ''}
                onChange={(e) => update({ portalApiKey: e.target.value })}
              />
              <button type="button" className={SETTINGS_GHOST_BUTTON_CLASS} onClick={() => setShowKey((v) => !v)} aria-label="Mostrar ou ocultar a chave">
                {showKey ? <EyeOff size={14} /> : <Eye size={14} />}
              </button>
            </div>
          </label>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <ul className="text-2xs text-muted-foreground space-y-0.5">
            {portalLines.map((l) => (
              <li key={l}>{l}</li>
            ))}
          </ul>
          <button type="button" disabled={busy} className={SETTINGS_GHOST_BUTTON_CLASS} onClick={() => void run(() => window.electronAPI.sendUsageReportNow())}>
            <Send size={14} /> Enviar agora
          </button>
        </div>
      </div>

      <div className="space-y-3 rounded-lg border border-border/70 p-4">
        <div className="flex items-center justify-between gap-3">
          <span className="text-xs font-semibold text-foreground">Pasta compartilhada (o app atualiza o próprio arquivo uma vez por dia)</span>
          <Switch checked={cfg.sharedFolderEnabled === true} onChange={(sharedFolderEnabled) => update({ sharedFolderEnabled })} label="Gravar na pasta compartilhada" />
        </div>
        <label className="space-y-1 text-xs text-muted-foreground block">
          Pasta
          <input className={SETTINGS_INPUT_CLASS} placeholder="\\servidor\hub-metricas" value={cfg.sharedFolder ?? ''} onChange={(e) => update({ sharedFolder: e.target.value })} />
        </label>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <ul className="text-2xs text-muted-foreground space-y-0.5">
            {sharedLines.map((l) => (
              <li key={l}>{l}</li>
            ))}
          </ul>
          <button type="button" disabled={busy} className={SETTINGS_GHOST_BUTTON_CLASS} onClick={() => void run(() => window.electronAPI.writeUsageReportShared())}>
            <FolderOutput size={14} /> Gravar agora
          </button>
        </div>
      </div>

      <UsageReportPreviewModal content={preview} onClose={() => setPreview(null)} />
    </section>
  );
};
