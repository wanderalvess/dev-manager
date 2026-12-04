import React, { useMemo, useState } from 'react';
import { ListPlus } from 'lucide-react';
import { CASE_STEPS_MAX, parseCaseSteps, type EvidenceCaseStep } from '../../../../shared/evidenceCaseSteps';
import { Modal } from '../ui/Modal';

const BTN =
  'h-10 px-3 border border-border rounded-[10px] bg-card hover:bg-muted text-sm font-medium text-foreground flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed';
const BTN_PRIMARY =
  'h-10 px-4 rounded-[10px] bg-primary text-primary-foreground hover:bg-primary/90 text-sm font-medium flex items-center justify-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed';

/** Cria os passos de um caso de teste (como no Zephyr) colando o roteiro: passo, dados de teste e resultado esperado. */
export const CaseStepsModal: React.FC<{ busy: boolean; onClose: () => void; onCreate: (steps: EvidenceCaseStep[]) => Promise<unknown> }> = ({ busy, onClose, onCreate }) => {
  const [text, setText] = useState('');
  const steps = useMemo(() => parseCaseSteps(text), [text]);

  const create = async () => {
    await onCreate(steps);
    onClose();
  };

  return (
    <Modal
      open
      onClose={onClose}
      size="xl"
      title="Passos do caso de teste"
      description="Cole os passos do caso (do Zephyr ou de qualquer lista): um por linha. Com colunas separadas por Tab ou por |, viram Passo, Dados de teste e Resultado esperado."
      footer={
        <>
          <button type="button" className={BTN} onClick={onClose}>
            Fechar
          </button>
          <button type="button" className={BTN_PRIMARY} disabled={busy || steps.length === 0} onClick={() => void create()}>
            <ListPlus className="w-4 h-4" /> Criar {steps.length > 0 ? `${steps.length} ${steps.length === 1 ? 'passo' : 'passos'}` : 'passos'}
          </button>
        </>
      }
    >
      <div className="space-y-3 pb-2">
        <textarea
          data-autofocus
          className="w-full h-56 resize-y px-3 py-2 border border-input rounded-[10px] bg-card text-xs font-mono text-foreground focus:outline-hidden focus:ring-2 focus:ring-ring"
          spellCheck={false}
          placeholder={'1. Abrir a tela de pedidos\n2. Informar o cliente | cliente 1234 | Dados do cliente carregados\n3. Salvar | | Mensagem de sucesso'}
          value={text}
          onChange={(e) => setText(e.target.value)}
        />
        {steps.length > 0 && (
          <ol className="max-h-48 overflow-auto space-y-1 rounded-[10px] border border-border bg-muted/20 p-2 text-xs">
            {steps.map((s, i) => (
              <li key={i} className="flex flex-col gap-0.5">
                <span className="font-medium text-foreground">
                  {i + 1}. {s.title}
                </span>
                {s.testData && <span className="text-muted-foreground pl-4">Dados: {s.testData}</span>}
                {s.expected && <span className="text-muted-foreground pl-4">Esperado: {s.expected}</span>}
              </li>
            ))}
          </ol>
        )}
        <p className="text-xs text-muted-foreground">
          Os passos entram sem print, como Pendente; tire o print em cada um depois. Até {CASE_STEPS_MAX} passos por vez.
        </p>
      </div>
    </Modal>
  );
};
