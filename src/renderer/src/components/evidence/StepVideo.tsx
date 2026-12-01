import React, { useEffect, useState } from 'react';
import { Video } from 'lucide-react';
import { api } from '../../services/apiBridge';

export interface StepVideoProps {
  sessionId: string;
  name: string;
}

/** Player embutido para o vídeo .webm gravado neste passo. */
export const StepVideo: React.FC<StepVideoProps> = ({ sessionId, name }) => {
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
        <span className="font-mono truncate">{name}</span>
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
