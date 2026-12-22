import React from 'react';
import { Loader2, Pause, Play, Square, Video } from 'lucide-react';
import type { EvidenceRecordingTarget, useEvidenceRecording } from '../../hooks/evidence/useEvidenceRecording';
import { useRecordingPreferences } from '../../hooks/recording/useRecordingPreferences';
import { EVIDENCE_VIDEO_QUALITY_OPTIONS, type EvidenceVideoQuality } from '../../utils/evidenceCapture';
import { updateRecordingPreferences } from '../../utils/recordingPreferences';
import { formatRecordingClock } from '../../utils/recordingStorage';
import { RecordingFolderField } from '../recording/RecordingFolderField';

const BUTTON =
  'h-8 px-2.5 border border-border rounded-[10px] bg-card hover:bg-muted text-xs font-medium text-foreground flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed';
const SELECT = 'h-8 px-3 border border-input rounded-[10px] bg-card text-xs text-foreground focus:outline-hidden focus:ring-2 focus:ring-ring';

/** Linha da gravação de vídeo em Evidências: gravar, pausar e parar, qualidade e onde salvar. */
export const VideoRecordingControls: React.FC<{ video: ReturnType<typeof useEvidenceRecording>; hasSource: boolean; busy: boolean }> = ({ video, hasSource, busy }) => {
  const { quality } = useRecordingPreferences();
  if (video.recording) {
    return (
      <div className="flex flex-wrap items-center gap-2">
        <button type="button" className={`${BUTTON} !bg-red-600 !text-white !border-red-600`} onClick={video.stop}>
          <Square className="w-3.5 h-3.5" /> Parar gravação
        </button>
        <button type="button" className={BUTTON} onClick={video.togglePause}>
          {video.paused ? <Play className="w-3.5 h-3.5" /> : <Pause className="w-3.5 h-3.5" />} {video.paused ? 'Continuar' : 'Pausar'}
        </button>
        <span className="text-xs text-red-600 font-medium tabular-nums">
          {video.paused ? 'Gravação pausada' : '● Gravando a tela'} · {formatRecordingClock(video.seconds)}
        </span>
      </div>
    );
  }
  return (
    <div className="flex flex-wrap items-center gap-2">
      <button type="button" className={BUTTON} disabled={!hasSource || busy || video.starting} title={hasSource ? 'Grava a tela ou janela escolhida em "Capturar de" até você clicar em Parar gravação' : 'Escolha a tela ou janela em "Capturar de" para gravar'} onClick={() => void video.start()}>
        {video.starting ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Video className="w-3.5 h-3.5" />} {video.starting ? 'Iniciando…' : 'Gravar vídeo'}
      </button>
      <select aria-label="Qualidade da gravação de vídeo" title="Qualidade da gravação: afeta o tamanho do arquivo e a fluidez" className={SELECT} value={quality} onChange={(e) => updateRecordingPreferences({ quality: e.target.value as EvidenceVideoQuality })}>
        {EVIDENCE_VIDEO_QUALITY_OPTIONS.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
      <label className="flex items-center gap-2 text-xs text-muted-foreground">
        Salvar vídeo em
        <select className={SELECT} value={video.target} onChange={(e) => video.setTarget(e.target.value as EvidenceRecordingTarget)}>
          <option value="evidence">Nesta evidência (vira um passo)</option>
          <option value="folder">Só numa pasta</option>
        </select>
      </label>
      {video.target === 'folder' && <RecordingFolderField />}
    </div>
  );
};
