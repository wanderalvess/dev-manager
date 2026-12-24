import React, { useCallback, useEffect, useState } from 'react';
import type { AppSettings, UsageReportSettings, UsageReportStatus } from '../../../../../shared/types';
import { downloadBlob } from '../../../utils/databaseExportUtils';
import { portalStatusLines, reportKeyPlaceholder, sharedStatusLines } from '../../../utils/usageReportView';
import { SETTINGS_BUTTON_CLASS, SETTINGS_GRID_2, SETTINGS_INPUT_CLASS, SettingsCard, SettingsField } from '../SettingsCard';
import { SavedSecretBadge, SettingsSecretInput } from '../SettingsControls';
import { showToast } from '../../ToastHost';
import { Switch } from '../../ui/Switch';
import { UsageReportPreviewModal } from './UsageReportPreviewModal';

interface UsageReportCardProps {
  settings: AppSettings;
  setSettings: React.Dispatch<React.SetStateAction<AppSettings>>;
}

interface DestinationProps {
  title: string;
  detail: string;
  enabled: boolean;
  onToggle: (enabled: boolean) => void;
  switchLabel: string;
  statusLines: string[];
  action: React.ReactNode;
  children: React.ReactNode;
}

/** Um dos dois caminhos do envio: liga, preenche e vê o último resultado. */
const Destination: React.FC<DestinationProps> = ({ title, detail, enabled, onToggle, switchLabel, statusLines, action, children }) => (
  <div className="flex min-w-0 flex-col gap-4 border-t border-border pt-4">
    <div className="flex items-start justify-between gap-4">
      <div>
        <h4 className="text-[13px] font-semibold text-foreground">{title}</h4>
        <p className="text-xs text-muted-foreground">{detail}</p>
      </div>
      <Switch checked={enabled} onChange={onToggle} label={switchLabel} />
    </div>
    {children}
    <div className="mt-auto flex flex-wrap items-end justify-between gap-3">
      <ul className="space-y-0.5 text-xs text-muted-foreground">
        {statusLines.map((line) => (
          <li key={line}>{line}</li>
        ))}
      </ul>
      {action}
    </div>
  </div>
);

/**
 * Uso → Enviar métricas (issue #14): API do Portal Tech e/ou JSON numa pasta compartilhada. Os dois caminhos levam o
 * mesmo relatório, ficam desligados até a pessoa configurar e mostram o que seria enviado antes de qualquer envio.
 * O envio usa o que está SALVO: por isso os botões pedem para salvar as configurações antes.
 */
export const UsageReportCard: React.FC<UsageReportCardProps> = ({ settings, setSettings }) => {
  const cfg = settings.usageReport ?? {};
  const [status, setStatus] = useState<UsageReportStatus | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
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

  return (
    <SettingsCard
      id="field-usageReport"
      title="Enviar métricas à equipe"
      description="Só contadores e durações, pelos caminhos que você ligar. Com a contagem de uso desligada, nada é enviado. Salve as alterações antes de enviar."
      actions={
        <>
          <button type="button" className={SETTINGS_BUTTON_CLASS} onClick={() => void withExport((e) => setPreview(e.content))}>
            Ver o que será enviado
          </button>
          <button type="button" className={SETTINGS_BUTTON_CLASS} onClick={() => void withExport((e) => downloadBlob(e.content, e.filename, 'application/json'))}>
            Exportar JSON
          </button>
        </>
      }
    >
      <div className={SETTINGS_GRID_2}>
        <Destination
          title="Portal Tech"
          detail="Uma vez por dia e ao abrir o app."
          enabled={cfg.portalEnabled === true}
          onToggle={(portalEnabled) => update({ portalEnabled })}
          switchLabel="Enviar ao Portal Tech"
          statusLines={portalStatusLines(status)}
          action={
            <button type="button" disabled={busy} className={SETTINGS_BUTTON_CLASS} onClick={() => void run(() => window.electronAPI.sendUsageReportNow())}>
              Enviar agora
            </button>
          }
        >
          <SettingsField label="Endereço do Portal" htmlFor="usage-portal-url">
            <input
              id="usage-portal-url"
              className={SETTINGS_INPUT_CLASS}
              placeholder="https://portal-da-equipe"
              value={cfg.portalUrl ?? ''}
              onChange={(e) => update({ portalUrl: e.target.value })}
            />
          </SettingsField>
          <SettingsField label="Chave de API" htmlFor="usage-portal-key" badge={<SavedSecretBadge saved={settings.hasUsageReportKey} />}>
            <SettingsSecretInput
              id="usage-portal-key"
              value={cfg.portalApiKey}
              onChange={(portalApiKey) => update({ portalApiKey })}
              saved={settings.hasUsageReportKey}
              placeholder={reportKeyPlaceholder(false)}
            />
          </SettingsField>
        </Destination>

        <Destination
          title="Pasta compartilhada"
          detail="O app atualiza o próprio arquivo uma vez por dia."
          enabled={cfg.sharedFolderEnabled === true}
          onToggle={(sharedFolderEnabled) => update({ sharedFolderEnabled })}
          switchLabel="Gravar na pasta compartilhada"
          statusLines={sharedStatusLines(status)}
          action={
            <button type="button" disabled={busy} className={SETTINGS_BUTTON_CLASS} onClick={() => void run(() => window.electronAPI.writeUsageReportShared())}>
              Gravar agora
            </button>
          }
        >
          <SettingsField label="Pasta" htmlFor="usage-shared-folder">
            <input
              id="usage-shared-folder"
              className={SETTINGS_INPUT_CLASS}
              placeholder="\\servidor\hub-metricas"
              value={cfg.sharedFolder ?? ''}
              onChange={(e) => update({ sharedFolder: e.target.value })}
            />
          </SettingsField>
        </Destination>
      </div>

      <UsageReportPreviewModal content={preview} onClose={() => setPreview(null)} />
    </SettingsCard>
  );
};
