import { FileText, Plus, Trash2 } from 'lucide-react';
import React, { useState } from 'react';
import { SPIKE_VERDICT_LABEL } from '../../../../../shared/spikeDocument';
import type { SpikeController } from '../../../hooks/evidence/useSpike';
import { requestConfirm } from '../../ui/confirmService';
import { BTN_PRIMARY, CARD, ICON_BTN, INPUT, LABEL } from './spikeUi';

/** Lista dos documentos de Spike e o formulário para começar um novo a partir da issue. */
export const SpikeHome: React.FC<{ spike: SpikeController }> = ({ spike }) => {
  const [issueKey, setIssueKey] = useState('');
  const [title, setTitle] = useState('');
  const canCreate = !spike.busy && (issueKey.trim() !== '' || title.trim() !== '');

  const create = () => {
    if (!canCreate) return;
    void spike.create({ issueKey: issueKey.trim() || undefined, title: title.trim() || undefined }).then(() => {
      setIssueKey('');
      setTitle('');
    });
  };

  const remove = async (sessionId: string, name: string) => {
    const ok = await requestConfirm({
      title: 'Apagar o documento de Spike?',
      message: `"${name}" deixa de existir como Spike. A sessão de evidência, com os prints e as provas, continua na lista de evidências.`,
      confirmLabel: 'Apagar documento',
      tone: 'danger'
    });
    if (ok) void spike.remove(sessionId);
  };

  return (
    <div className="grid gap-4 content-start lg:grid-cols-[400px_1fr]">
      <div className={`${CARD} p-4 space-y-3 self-start`}>
        <h2 className="text-base font-semibold text-foreground">Novo Spike</h2>
        <p className="text-[13px] text-muted-foreground">Com a issue, o título, a descrição e as horas vêm do Jira. Uma sessão de evidência é criada junto, para os prints e as provas.</p>
        <div className="space-y-1.5">
          <label className={LABEL} htmlFor="spike-issue">Issue do Jira</label>
          <input id="spike-issue" className={INPUT} placeholder="PROJETO-123" value={issueKey} onChange={(e) => setIssueKey(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && create()} />
        </div>
        <div className="space-y-1.5">
          <label className={LABEL} htmlFor="spike-title">Título (opcional com a issue)</label>
          <input id="spike-title" className={INPUT} placeholder="Estudo para exportar o fator de preço" value={title} onChange={(e) => setTitle(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && create()} />
        </div>
        <button type="button" className={BTN_PRIMARY} disabled={!canCreate} onClick={create}>
          <Plus className="w-4 h-4" /> {spike.busy ? 'Criando…' : 'Criar Spike'}
        </button>
      </div>

      <div className={`${CARD} p-4 self-start`}>
        <h2 className="text-base font-semibold text-foreground mb-3">Seus Spikes</h2>
        {spike.list.length === 0 && <p className="text-[13px] text-muted-foreground py-2">Comece pelo formulário ao lado. Os documentos ficam nesta máquina, na pasta de evidências.</p>}
        <ul className="space-y-1">
          {spike.list.map((item) => (
            <li key={item.sessionId} className="flex items-center gap-2 rounded-[10px] hover:bg-muted px-2 py-1.5">
              <FileText className="w-4 h-4 text-muted-foreground shrink-0" />
              <button type="button" className="flex-1 min-w-0 text-left cursor-pointer" onClick={() => void spike.open(item.sessionId)}>
                <div className="text-sm font-medium text-foreground truncate">{item.title}</div>
                <div className="text-xs text-muted-foreground">
                  {[item.issueKey, item.verdict ? SPIKE_VERDICT_LABEL[item.verdict] : 'Sem veredito', new Date(item.updatedAt).toLocaleString('pt-BR')].filter(Boolean).join(' · ')}
                </div>
              </button>
              <button type="button" className={ICON_BTN} aria-label={`Apagar o Spike ${item.title}`} title="Apagar o documento" onClick={() => void remove(item.sessionId, item.title)}>
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
};
