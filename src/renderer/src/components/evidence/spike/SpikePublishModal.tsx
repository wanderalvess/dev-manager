import { Paperclip, Send } from 'lucide-react';
import React, { useEffect, useState } from 'react';
import { SPIKE_COMMENT_MODES, SPIKE_COMMENT_MODE_LABEL, type SpikeCommentMode, type SpikeJiraPreview } from '../../../../../shared/spikeJira';
import type { SpikeController } from '../../../hooks/evidence/useSpike';
import { showToast } from '../../ToastHost';
import { Modal } from '../../ui/Modal';
import { BTN, BTN_PRIMARY, LABEL, TEXTAREA } from './spikeUi';

/** Prévia da publicação no Jira: o que será anexado e o comentário, que a pessoa escolhe e pode editar. Nada sai antes do botão. */
export const SpikePublishModal: React.FC<{ spike: SpikeController; onClose: () => void }> = ({ spike, onClose }) => {
  const [mode, setMode] = useState<SpikeCommentMode>('full');
  const [preview, setPreview] = useState<SpikeJiraPreview | null>(null);
  const [comment, setComment] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const { previewJira } = spike;
  const published = spike.view?.doc.published;

  useEffect(() => {
    let alive = true;
    void previewJira(mode).then((next) => {
      if (!alive || !next) return;
      setPreview(next);
      setComment(next.comment);
    });
    return () => {
      alive = false;
    };
  }, [mode, previewJira]);

  const blocked = !preview || !preview.issueKey || preview.problems.length > 0;
  const publish = async () => {
    if (blocked) return;
    setSending(true);
    setError(null);
    const result = await spike.publishJira({ mode, comment: mode === 'none' ? undefined : comment });
    setSending(false);
    if (!result) return;
    if (result.success) {
      showToast(`Publicado em ${result.issueKey}: ${result.attached.length} ${result.attached.length === 1 ? 'anexo' : 'anexos'}${result.commentPosted ? ' e o comentário' : ''}.`, 'success');
      onClose();
    } else {
      const sent = result.attached.length ? ` Já foram anexados: ${result.attached.join(', ')}.` : '';
      setError(`${result.error ?? 'A publicação falhou.'}${sent}`);
    }
  };

  return (
    <Modal open onClose={onClose} size="xl" dismissible={!sending} title="Publicar o Spike no Jira" description="Confira os anexos e o comentário. Nada é enviado antes de você confirmar.">
      <div className="space-y-4 text-sm">
        {!preview && <p className="text-muted-foreground">Montando a prévia…</p>}
        {preview && !preview.issueKey && <p className="text-danger">Este Spike não tem issue. Informe a chave da issue no documento para publicar.</p>}
        {preview && preview.problems.length > 0 && (
          <div className="rounded-[10px] border border-danger/40 bg-danger/10 p-3">
            <p className="font-semibold text-danger">Falta preencher antes de publicar</p>
            <ul className="list-disc pl-5 mt-1 text-foreground">
              {preview.problems.map((p, i) => (
                <li key={`${p.section}-${i}`}>{p.message}</li>
              ))}
            </ul>
          </div>
        )}
        {published && (
          <p className="rounded-[10px] border border-warning/40 bg-warning/10 p-3 text-foreground">
            Este Spike já foi publicado em {published.issueKey} em {new Date(published.at).toLocaleString('pt-BR')}. Publicar de novo anexa outro PDF e, se houver, posta outro comentário.
          </p>
        )}
        {preview && (
          <>
            <div className="space-y-1.5">
              <span className={LABEL}>Anexos ({preview.attachments.length})</span>
              <ul className="space-y-1">
                {preview.attachments.map((name) => (
                  <li key={name} className="flex items-center gap-2 text-foreground">
                    <Paperclip className="w-3.5 h-3.5 text-muted-foreground" /> <span className="font-mono text-[13px]">{name}</span>
                  </li>
                ))}
              </ul>
              {preview.missing.length > 0 && <p className="text-xs text-warning">Não estão mais na pasta da sessão e não serão enviados: {preview.missing.join(', ')}.</p>}
            </div>
            <div className="space-y-1.5">
              <span className={LABEL}>Comentário na issue</span>
              <div className="flex flex-wrap gap-1.5" role="radiogroup" aria-label="Comentário na issue">
                {SPIKE_COMMENT_MODES.map((m) => (
                  <button key={m} type="button" role="radio" aria-checked={mode === m} disabled={sending} onClick={() => setMode(m)}
                    className={`px-3 py-1.5 rounded-[8px] border text-xs font-semibold cursor-pointer focus:outline-hidden focus:ring-2 focus:ring-ring ${mode === m ? 'bg-primary text-primary-foreground border-primary' : 'bg-card text-foreground border-border hover:bg-muted'}`}>
                    {SPIKE_COMMENT_MODE_LABEL[m]}
                  </button>
                ))}
              </div>
              {mode === 'none' ? (
                <p className="text-[13px] text-muted-foreground">Só os anexos vão para a issue. Nenhum comentário é postado.</p>
              ) : (
                <>
                  <textarea className={`${TEXTAREA} font-mono text-[13px] min-h-[220px]`} aria-label="Texto do comentário" value={comment} disabled={sending} onChange={(e) => setComment(e.target.value)} />
                  <p className="text-xs text-muted-foreground">Texto na marcação do Jira. Pode editar; trocar o formato acima refaz o texto proposto.</p>
                </>
              )}
            </div>
          </>
        )}
        {error && <p className="rounded-[10px] border border-danger/40 bg-danger/10 p-3 text-danger">{error}</p>}
        <div className="flex justify-end gap-2 pt-1">
          <button type="button" className={BTN} disabled={sending} onClick={onClose}>Cancelar</button>
          <button type="button" className={BTN_PRIMARY} disabled={blocked || sending || (mode !== 'none' && !comment.trim())} onClick={() => void publish()}>
            <Send className="w-3.5 h-3.5" /> {sending ? 'Publicando…' : preview?.issueKey ? `Publicar em ${preview.issueKey}` : 'Publicar'}
          </button>
        </div>
      </div>
    </Modal>
  );
};
