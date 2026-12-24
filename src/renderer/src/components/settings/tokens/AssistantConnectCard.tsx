import React, { useCallback, useEffect, useState } from 'react';
import { MCP_READ_TOOL_COUNT } from '../../../../../shared/mcpCatalog';
import { ASSISTANT_NEXT_STEP, type AssistantConnectState, type AssistantId, type AssistantTarget } from '../../../../../shared/assistantConnect';
import { requestConfirm } from '../../ui/confirmService';
import { AppliesNowTag } from '../AppliesNowTag';
import { SettingsCard, SettingsEmpty, SETTINGS_BUTTON_CLASS, SETTINGS_PRIMARY_BUTTON_CLASS } from '../SettingsCard';

const errorText = (e: unknown): string => (e instanceof Error ? e.message : String(e));

const STATUS: Record<AssistantTarget['status'], { text: string; tone: string }> = {
  absent: { text: 'não conectado', tone: 'text-muted-foreground' },
  connected: { text: 'conectado', tone: 'text-success' },
  different: { text: 'registrado de outra forma', tone: 'text-warning' },
  unreadable: { text: 'arquivo com erro de JSON', tone: 'text-danger' }
};

interface AssistantRowProps {
  target: AssistantTarget;
  busy: boolean;
  disabled: boolean;
  onConnect: () => void;
}

export const AssistantRow: React.FC<AssistantRowProps> = ({ target, busy, disabled, onConnect }) => (
  <li className="flex flex-wrap items-center gap-2 py-2">
    <div className="min-w-0 flex-1 basis-48">
      <p className="text-[13px] font-semibold text-foreground">
        {target.label}
        <span className={`ml-2 text-xs font-normal ${STATUS[target.status].tone}`}>
          {STATUS[target.status].text}
          {target.readOnly && ', somente leitura'}
        </span>
      </p>
      <p className="truncate font-mono text-xs text-muted-foreground" title={target.file}>
        {target.file}
      </p>
      {target.duplicates.length > 0 && (
        <p className="text-xs text-warning">
          O Hub também está neste arquivo como {target.duplicates.map((d) => `"${d}"`).join(', ')}. Apague esse registro para as ferramentas não aparecerem repetidas.
        </p>
      )}
    </div>
    <button
      type="button"
      className={target.status === 'absent' ? SETTINGS_PRIMARY_BUTTON_CLASS : SETTINGS_BUTTON_CLASS}
      disabled={disabled || target.status === 'unreadable'}
      aria-label={`${target.status === 'absent' ? 'Conectar' : 'Conectar de novo'}: ${target.label}`}
      onClick={onConnect}
    >
      {busy ? 'Testando…' : target.status === 'absent' ? 'Conectar' : 'Conectar de novo'}
    </button>
  </li>
);

/** Registra o MCP do Hub no VS Code, IntelliJ e Claude Code, sem a pessoa editar JSON. */
export const AssistantConnectCard: React.FC = () => {
  const [state, setState] = useState<AssistantConnectState | null>(null);
  const [readOnly, setReadOnly] = useState(false);
  const [busy, setBusy] = useState<AssistantId | null>(null);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);

  const reload = useCallback(async () => {
    const next = await window.electronAPI.assistantConnectState();
    setState(next);
    return next;
  }, []);

  useEffect(() => {
    reload()
      .then((s) => setReadOnly(s.targets.some((t) => t.readOnly)))
      .catch((e) => setMessage({ ok: false, text: `Não foi possível procurar os assistentes: ${errorText(e)}` }));
  }, [reload]);

  const connect = async (target: AssistantTarget) => {
    if (target.status === 'different') {
      const ok = await requestConfirm({
        title: `Trocar o registro do Hub em ${target.label}?`,
        message: 'Já existe um "hub-manager" que inicia de outro jeito. Ele passa a usar este Hub instalado; os outros servidores não mudam.',
        confirmLabel: 'Trocar',
        tone: 'warning'
      });
      if (!ok) return;
    }
    setBusy(target.id);
    setMessage(null);
    try {
      const res = await window.electronAPI.assistantConnect(target.id, readOnly);
      if (!res.success) throw new Error(res.error || 'O registro não foi concluído.');
      setMessage({ ok: true, text: `${target.label}: servidor testado (${res.tools} ferramentas) e registro gravado. ${ASSISTANT_NEXT_STEP[target.id]}` });
      await reload();
    } catch (e) {
      setMessage({ ok: false, text: `${target.label}: ${errorText(e)}` });
    } finally {
      setBusy(null);
    }
  };

  return (
    <SettingsCard
      id="field-assistant-connect"
      title="Conectar ao assistente"
      description="Deixa o Copilot ou o Claude usar as ferramentas do Hub nesta máquina. O Hub testa o servidor e grava o registro; os outros servidores do arquivo não mudam."
      actions={<AppliesNowTag />}
    >
      {state?.unavailable && <SettingsEmpty>{state.unavailable}</SettingsEmpty>}
      {state && !state.unavailable && state.targets.length === 0 && (
        <SettingsEmpty>Nenhum assistente encontrado. O Hub procura VS Code, IntelliJ com GitHub Copilot e Claude Code.</SettingsEmpty>
      )}
      {state && state.targets.length > 0 && (
        <>
          <label className="flex items-start gap-2 text-xs text-muted-foreground cursor-pointer">
            <input type="checkbox" className="mt-0.5" checked={readOnly} disabled={!!busy} onChange={(e) => setReadOnly(e.target.checked)} />
            <span>
              <span className="font-semibold text-foreground">Somente leitura.</span> O assistente recebe só as {MCP_READ_TOOL_COUNT} ferramentas de consulta. Vale para as próximas conexões que você fizer aqui.
            </span>
          </label>
          <ul className="divide-y divide-border border-t border-border">
            {state.targets.map((t) => (
              <AssistantRow key={t.id} target={t} busy={busy === t.id} disabled={!!busy} onConnect={() => void connect(t)} />
            ))}
          </ul>
        </>
      )}
      {message && (
        <p role={message.ok ? 'status' : 'alert'} className={`text-xs ${message.ok ? 'text-success' : 'text-danger'}`}>
          {message.text}
        </p>
      )}
    </SettingsCard>
  );
};
