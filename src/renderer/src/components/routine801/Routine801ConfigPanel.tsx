import React from 'react';
import { CheckCircle2, AlertCircle } from 'lucide-react';
import { settingsPath } from '../../utils/settingsPath';
import { FIELD_CLASS, PRIMARY_CLASS, SECONDARY_CLASS } from '../routines/areaUi';

interface Routine801ConfigPanelProps {
  draftUrl: string;
  /** WTA das Configurações, usado quando esta aba não tem endereço próprio. */
  defaultUrl: string;
  isTesting: boolean;
  testResult: { ok: boolean; message: string } | null;
  onChangeUrl: (value: string) => void;
  onTest: () => void;
  onSave: () => void;
  onCancel: () => void;
}

/** Endereço do WTA só desta aba. Nada muda na lista nem no destino até salvar. */
export const Routine801ConfigPanel: React.FC<Routine801ConfigPanelProps> = ({ draftUrl, defaultUrl, isTesting, testResult, onChangeUrl, onTest, onSave, onCancel }) => (
  <form
    className="px-3.5 py-3 border-b border-border bg-muted/30 space-y-2 text-[13px] shrink-0"
    onSubmit={(e) => {
      e.preventDefault();
      onSave();
    }}
  >
    <label htmlFor="routine801-url-input" className="block font-semibold text-foreground">Endereço do WTA desta aba</label>
    <div className="flex flex-wrap items-center gap-2">
      <input id="routine801-url-input" type="text" value={draftUrl} onChange={(e) => onChangeUrl(e.target.value)} placeholder={defaultUrl} className={`${FIELD_CLASS} flex-1 min-w-56 font-mono`} />
      <button type="button" onClick={onTest} disabled={isTesting} className={SECONDARY_CLASS}>{isTesting ? 'Testando…' : 'Testar conexão'}</button>
      <button type="button" onClick={onCancel} className={SECONDARY_CLASS}>Cancelar</button>
      <button type="submit" className={PRIMARY_CLASS}>Salvar</button>
    </div>
    <p className="text-xs text-muted-foreground">
      Vazio usa o WTA de {settingsPath('routines')}: <span className="font-mono">{defaultUrl}</span>
    </p>
    {testResult && (
      <p role="status" className={`flex items-center gap-1.5 ${testResult.ok ? 'text-success' : 'text-danger'}`}>
        {testResult.ok ? <CheckCircle2 className="w-4 h-4 shrink-0" /> : <AlertCircle className="w-4 h-4 shrink-0" />}
        {testResult.message}
      </p>
    )}
  </form>
);
