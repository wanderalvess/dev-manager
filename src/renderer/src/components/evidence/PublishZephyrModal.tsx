import React, { useMemo, useState } from 'react';
import { Send } from 'lucide-react';
import { buildZephyrExecutionBody } from '../../../../shared/evidenceZephyrResult';
import { buildZephyrAttachmentPlan } from '../../../../shared/evidenceZephyrAttachments';
import { zephyrKeyKind, type EvidenceSession } from '../../../../shared/evidenceTypes';
import { Modal } from '../ui/Modal';

const BTN =
  'h-10 px-3 border border-border rounded-[10px] bg-card hover:bg-muted text-sm font-medium text-foreground flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed';
const BTN_PRIMARY =
  'h-10 px-4 rounded-[10px] bg-primary text-primary-foreground hover:bg-primary/90 text-sm font-medium flex items-center justify-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed';
const INPUT = 'h-10 px-3 border border-input rounded-[10px] bg-card text-sm font-mono text-foreground focus:outline-hidden focus:ring-2 focus:ring-ring w-full';

/** Mostra exatamente o que vai para o Zephyr e só libera o envio com a autorização do QA. */
export const PublishZephyrModal: React.FC<{
  session: EvidenceSession;
  busy: boolean;
  onClose: () => void;
  onPublish: (input: { cycleKey: string; caseKey: string; attachPrints: boolean }) => Promise<unknown> | void;
}> = ({ session, busy, onClose, onPublish }) => {
  const [cycleKey, setCycleKey] = useState(() => session.cycleKey ?? '');
  const [caseKey, setCaseKey] = useState(() => (zephyrKeyKind(session.task) === 'case' ? session.task.trim().toUpperCase() : ''));
  const [authorized, setAuthorized] = useState(false);
  const [attachPrints, setAttachPrints] = useState(true);
  const prints = useMemo(() => buildZephyrAttachmentPlan(session.steps), [session.steps]);

  const preview = useMemo(() => {
    try {
      return { body: buildZephyrExecutionBody(session.steps), error: null as string | null };
    } catch (err) {
      return { body: null, error: err instanceof Error ? err.message : String(err) };
    }
  }, [session.steps]);

  const canSend = !busy && authorized && !preview.error && cycleKey.trim() !== '' && caseKey.trim() !== '';

  return (
    <Modal
      open
      onClose={onClose}
      size="lg"
      title="Publicar resultado no Zephyr"
      description="Confira o que vai ser registrado. Nada é enviado antes da autorização."
      footer={
        <>
          <button type="button" className={BTN} onClick={onClose}>
            Cancelar
          </button>
          <button type="button" className={BTN_PRIMARY} disabled={!canSend} onClick={() => void onPublish({ cycleKey, caseKey, attachPrints: attachPrints && prints.length > 0 })}>
            <Send className="w-4 h-4" /> Publicar no Zephyr
          </button>
        </>
      }
    >
      <div className="space-y-4 pb-2">
        <div className="grid gap-3 md:grid-cols-2">
          <div>
            <label htmlFor="zephyr-cycle" className="text-xs font-medium text-muted-foreground">Ciclo de teste</label>
            <input id="zephyr-cycle" className={INPUT} placeholder="Ex.: DDWMISSI-C123" value={cycleKey} onChange={(e) => setCycleKey(e.target.value)} />
          </div>
          <div>
            <label htmlFor="zephyr-case" className="text-xs font-medium text-muted-foreground">Caso de teste</label>
            <input id="zephyr-case" className={INPUT} placeholder="Ex.: DDWMISSI-T1612" value={caseKey} onChange={(e) => setCaseKey(e.target.value)} />
          </div>
        </div>

        {preview.error && <p className="text-sm text-red-600" role="alert">{preview.error}</p>}

        {preview.body && (
          <div className="rounded-[10px] border border-border bg-muted/20 p-3 text-xs space-y-1">
            <p className="font-semibold text-foreground">Resultado geral: {preview.body.status}</p>
            <p className="text-muted-foreground">{preview.body.comment}</p>
            <ol className="pl-4 list-decimal space-y-0.5 text-foreground">
              {session.steps.map((s, i) => (
                <li key={s.id}>
                  {s.title} · <span className="font-medium">{preview.body?.scriptResults[i]?.status}</span>
                </li>
              ))}
            </ol>
          </div>
        )}

        {prints.length > 0 && (
          <div className="rounded-[10px] border border-border bg-muted/20 p-3 text-xs space-y-1.5">
            <label className="flex items-start gap-2 text-sm text-foreground cursor-pointer">
              <input type="checkbox" className="mt-1" checked={attachPrints} onChange={(e) => setAttachPrints(e.target.checked)} />
              <span>
                Anexar {prints.length === 1 ? 'o print' : `os ${prints.length} prints`} à execução no Zephyr
              </span>
            </label>
            {attachPrints && (
              <p className="max-h-20 overflow-y-auto text-muted-foreground font-mono break-words">
                {prints.map((p) => p.name).join(' · ')}
              </p>
            )}
            <p className="text-muted-foreground">Os prints vão como anexos da execução, com o número do passo no nome. Se algum não subir, o resultado continua gravado e a tela avisa qual faltou.</p>
          </div>
        )}

        <label className="flex items-start gap-2 text-sm text-foreground cursor-pointer">
          <input type="checkbox" className="mt-1" checked={authorized} onChange={(e) => setAuthorized(e.target.checked)} />
          <span>Sim, li o que será registrado no Zephyr e autorizo o envio.</span>
        </label>
      </div>
    </Modal>
  );
};
