import React, { useEffect, useState } from 'react';
import { Trash2, Video } from 'lucide-react';
import { requestConfirm } from '../ui/confirmService';
import { api } from '../../services/apiBridge';

export interface StepVideoProps {
  sessionId: string;
  name: string;
  onRemove?: () => void;
}

/** Player embutido para o vídeo .webm gravado neste passo. */
export const StepVideo: React.FC<StepVideoProps> = ({ sessionId, name, onRemove }) => {
  const [src, setSrc] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let cancelled = false;
    setSrc(null);
    setFailed(false);
    api
      .evidenceGetVideo(sessionId, name)
      .then((url) => {
        if (cancelled) return;
        if (url) setSrc(url);
        else setFailed(true);
      })
      .catch(() => {
        if (!cancelled) setFailed(true);
      });
    return () => {
      cancelled = true;
    };
  }, [sessionId, name]);

  return (
    <div className="rounded-[10px] border border-border bg-muted/20 p-2.5 space-y-2">
      <div className="flex items-center gap-2 text-xs text-muted-foreground">
        <Video className="w-3.5 h-3.5 text-primary shrink-0" />
        <span className="font-mono truncate flex-1">{name}</span>
        {onRemove && (
          <button
            type="button"
            title="Remover vídeo"
            aria-label="Remover vídeo"
            className="shrink-0 p-1.5 rounded-[8px] text-muted-foreground hover:text-red-600 hover:bg-muted cursor-pointer"
            onClick={() => void requestConfirm({ title: 'Remover a gravação?', message: `O arquivo ${name} é apagado; o passo e as provas continuam.`, confirmLabel: 'Remover gravação', tone: 'danger' }).then((ok) => ok && onRemove())}
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        )}
      </div>
      {src ? (
        <video
          src={src}
          controls
          preload="metadata"
          className="w-full max-h-[380px] rounded-[8px] border border-border bg-black"
        />
      ) : (
        <div className="h-24 rounded-[8px] border border-dashed border-border flex items-center justify-center text-xs text-muted-foreground">
          {failed ? 'Não foi possível carregar o vídeo.' : 'Carregando vídeo…'}
        </div>
      )}
    </div>
  );
};
