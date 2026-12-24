import React, { useEffect, useState } from 'react';
import { ShieldCheck } from 'lucide-react';
import { buildElicitationContent, type McpElicitationAnswer, type McpElicitationField, type McpElicitationRequest, type McpElicitationValue } from '../../../../shared/mcpElicitation';
import { showToast } from '../ToastHost';
import { LAYER } from '../ui/layers';
import { Modal } from '../ui/Modal';
import { BTN_PRIMARY, BTN_SECONDARY, INPUT, LABEL } from '../qaZephyr/styles';

const FieldInput: React.FC<{ field: McpElicitationField; value: McpElicitationValue | undefined; onChange: (v: McpElicitationValue | undefined) => void }> = ({ field, value, onChange }) => {
  if (field.kind === 'choice' || field.kind === 'multi') {
    const list = Array.isArray(value) ? value : [];
    return (
      <div className="space-y-1.5" role={field.kind === 'choice' ? 'radiogroup' : 'group'} aria-label={field.label}>
        {field.options.map((o) => (
          <label key={o.value} className="flex items-center gap-2 text-sm text-foreground cursor-pointer">
            <input
              type={field.kind === 'choice' ? 'radio' : 'checkbox'}
              name={field.name}
              checked={field.kind === 'choice' ? value === o.value : list.includes(o.value)}
              onChange={(e) => onChange(field.kind === 'choice' ? o.value : e.target.checked ? [...list, o.value] : list.filter((v) => v !== o.value))}
            />
            {o.label}
          </label>
        ))}
      </div>
    );
  }
  if (field.kind === 'boolean') return <input type="checkbox" aria-label={field.label} checked={value === true} onChange={(e) => onChange(e.target.checked)} />;
  return <input className={INPUT} aria-label={field.label} type={field.kind === 'number' ? 'number' : 'text'} value={String(value ?? '')} onChange={(e) => onChange(e.target.value)} />;
};

const ElicitationDialog: React.FC<{ request: McpElicitationRequest; onAnswer: (a: McpElicitationAnswer) => void }> = ({ request, onAnswer }) => {
  const [values, setValues] = useState<Record<string, McpElicitationValue | undefined>>({});
  const { content, missing } = buildElicitationContent(request.fields, values);
  return (
    <Modal
      open
      onClose={() => onAnswer({ action: 'cancel' })}
      size="lg"
      zIndexClass={LAYER.confirm}
      closeOnEscape={false}
      closeOnBackdrop={false}
      icon={<ShieldCheck className="w-5 h-5 text-primary" />}
      title={`${request.serverName} pede sua confirmação`}
      description="Leia antes de responder. Sem resposta em alguns minutos, o servidor cancela o pedido."
      footer={
        <>
          <button type="button" className={BTN_SECONDARY} onClick={() => onAnswer({ action: 'decline' })}>Recusar</button>
          <button type="button" className={BTN_PRIMARY} disabled={missing.length > 0} title={missing.length ? `Falta responder: ${missing.join(', ')}` : undefined} onClick={() => onAnswer({ action: 'accept', content })}>
            Confirmar
          </button>
        </>
      }
    >
      <div className="space-y-4">
        <div className="max-h-72 overflow-y-auto whitespace-pre-wrap break-words rounded-[10px] border border-border bg-muted/40 p-3 text-sm text-foreground">{request.message}</div>
        {request.fields.map((f) => (
          <div key={f.name} className="space-y-1.5">
            <div className={LABEL}>{f.label}{f.required ? ' (obrigatório)' : ''}</div>
            {f.description && <p className="text-xs text-muted-foreground">{f.description}</p>}
            <FieldInput field={f} value={values[f.name]} onChange={(v) => setValues((prev) => ({ ...prev, [f.name]: v }))} />
          </div>
        ))}
      </div>
    </Modal>
  );
};

/** Montado uma vez na raiz: mostra, um por vez, os pedidos de confirmação dos servidores MCP. */
export const McpElicitationHost: React.FC = () => {
  const [queue, setQueue] = useState<McpElicitationRequest[]>([]);
  useEffect(() => {
    const offAsk = window.electronAPI.onQaMcpElicitation((req) => setQueue((prev) => [...prev, req]));
    const offClosed = window.electronAPI.onQaMcpElicitationClosed((id) => setQueue((prev) => prev.filter((r) => r.requestId !== id)));
    return () => {
      offAsk();
      offClosed();
    };
  }, []);
  const current = queue[0];
  if (!current) return null;
  const answer = (a: McpElicitationAnswer) => {
    window.electronAPI
      .qaMcpAnswerElicitation(current.requestId, a)
      .then((valid) => {
        if (!valid) showToast('O pedido já tinha expirado: sua resposta não valeu. Envie de novo.', 'error');
      })
      .catch(() => showToast('Não foi possível enviar sua resposta ao servidor MCP.', 'error'));
    setQueue((prev) => prev.filter((r) => r.requestId !== current.requestId));
  };
  return <ElicitationDialog key={current.requestId} request={current} onAnswer={answer} />;
};
