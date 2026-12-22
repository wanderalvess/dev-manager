import React from 'react';
import { Loader2, Pause, Play, Settings2, Square, Video, X } from 'lucide-react';
import { EVIDENCE_VIDEO_QUALITY_OPTIONS, type EvidenceVideoQuality } from '../../utils/evidenceCapture';
import { formatRecordingClock } from '../../utils/recordingStorage';
import { updateRecordingPreferences } from '../../utils/recordingPreferences';
import { useRecordingPreferences } from '../../hooks/recording/useRecordingPreferences';
import { HUB_MONITOR, type useRdpRecording } from '../../hooks/terminalServers/useRdpRecording';
import { RecordingFolderField } from '../recording/RecordingFolderField';

type Recording = ReturnType<typeof useRdpRecording>;

const iconButton =
  'p-2 rounded-lg text-muted-foreground hover:text-foreground hover:bg-muted transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-default focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring';
const field =
  'h-8 rounded-md border border-border bg-background px-2 text-xs text-foreground focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring';

const NOTICE_COLOR = { info: 'text-success', warning: 'text-warning', error: 'text-danger' };

/** Gravar / Pausar / Parar e o botão que abre as opções, para a barra de abas. */
export const RdpRecordButtons: React.FC<{ rec: Recording; canStart: boolean; optionsOpen: boolean; onToggleOptions: () => void }> = ({ rec, canStart, optionsOpen, onToggleOptions }) => (
  <>
    {rec.recording ? (
      <>
        <button type="button" className={iconButton} onClick={rec.togglePause} aria-label={rec.paused ? 'Continuar a gravação' : 'Pausar a gravação'} title={rec.paused ? 'Continuar a gravação' : 'Pausar a gravação'}>
          {rec.paused ? <Play className="w-4 h-4" /> : <Pause className="w-4 h-4" />}
        </button>
        <button type="button" onClick={rec.stop} className="flex items-center gap-1.5 h-8 px-2.5 mr-1 rounded-lg bg-danger text-white text-xs font-semibold cursor-pointer focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring" title="Parar a gravação e salvar">
          <Square className="w-3.5 h-3.5" aria-hidden /> Parar <span className="tabular-nums">{formatRecordingClock(rec.seconds)}</span>
          {rec.paused && <span className="font-normal">(pausada)</span>}
        </button>
      </>
    ) : (
      <button type="button" className={iconButton} disabled={!canStart || rec.starting} aria-busy={rec.starting} onClick={() => void rec.start()} aria-label="Gravar a tela" title={canStart ? 'Grava a tela escolhida nas opções (por padrão, o monitor do Hub) até você parar' : 'Abra uma sessão para gravar'}>
        {rec.starting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Video className="w-4 h-4" />}
      </button>
    )}
    <button type="button" className={`${iconButton} flex items-center gap-1.5 text-xs font-medium ${optionsOpen ? 'bg-muted text-foreground' : ''}`} disabled={rec.recording} aria-expanded={optionsOpen} onClick={onToggleOptions} title="Opções da gravação: o que gravar, onde salvar e qualidade">
      <Settings2 className="w-4 h-4" aria-hidden /> Onde salvar
    </button>
  </>
);

const RecordingOptions: React.FC<{ rec: Recording }> = ({ rec }) => {
  const { quality } = useRecordingPreferences();
  const screens = rec.sources.filter((s) => s.isScreen);
  const windows = rec.sources.filter((s) => !s.isScreen);
  const windowChosen = windows.some((s) => s.id === rec.sourceId);
  return (
    <>
      <label className="flex items-center gap-2 text-muted-foreground">
        Gravar
        <select className={`${field} max-w-64`} value={rec.sourceId} onFocus={() => void rec.refreshSources()} onChange={(e) => rec.setSourceId(e.target.value)}>
          <option value={HUB_MONITOR}>Monitor em que o Hub está</option>
          {screens.length > 0 && (
            <optgroup label="Monitores">
              {screens.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.label}
                </option>
              ))}
            </optgroup>
          )}
          {windows.length > 0 && (
            <optgroup label="Janelas">
              {windows.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.label}
                </option>
              ))}
            </optgroup>
          )}
        </select>
      </label>
      <label className="flex items-center gap-2 text-muted-foreground">
        Salvar em
        <select className={`${field} max-w-64`} value={rec.target} onChange={(e) => rec.setTarget(e.target.value)}>
          <option value="folder">Pasta</option>
          {rec.evidences.map((e) => (
            <option key={e.id} value={e.id}>
              Evidência: {e.title || e.task}
            </option>
          ))}
        </select>
      </label>
      {rec.target === 'folder' && <RecordingFolderField />}
      <label className="flex items-center gap-2 text-muted-foreground">
        Qualidade
        <select className={field} value={quality} onChange={(e) => updateRecordingPreferences({ quality: e.target.value as EvidenceVideoQuality })}>
          {EVIDENCE_VIDEO_QUALITY_OPTIONS.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>
      </label>
      <span className="text-muted-foreground">
        {windowChosen ? 'Grava só essa janela: a sessão aberta na aba do Hub não aparece no vídeo.' : 'Grava o monitor inteiro, não só esta aba.'}
      </span>
    </>
  );
};

/**
 * Faixa abaixo da barra de abas: opções de gravação e o aviso do resultado. Fica na página (e não num menu flutuante)
 * porque a sessão é uma janela do Windows sobre a área abaixo da barra: o que flutuasse ali ficaria escondido atrás dela.
 */
export const RdpRecordingStrip: React.FC<{ rec: Recording; optionsOpen: boolean }> = ({ rec, optionsOpen }) => {
  const showOptions = optionsOpen && !rec.recording;
  if (!showOptions && !rec.notice) return null;
  return (
    <div className="shrink-0 flex flex-wrap items-center gap-x-4 gap-y-2 px-3 py-2 border-b border-border bg-muted/40 text-xs">
      {showOptions && <RecordingOptions rec={rec} />}
      {rec.notice && (
        <span role={rec.notice.kind === 'info' ? 'status' : 'alert'} className={`flex flex-wrap items-center gap-2 font-medium ${NOTICE_COLOR[rec.notice.kind]}`}>
          {rec.notice.text}
          {rec.notice.file && <span className="font-mono font-normal text-foreground break-all">{rec.notice.file}</span>}
          <button type="button" onClick={rec.dismissNotice} aria-label="Dispensar aviso" className="p-0.5 rounded text-muted-foreground hover:text-foreground cursor-pointer">
            <X className="w-3 h-3" />
          </button>
        </span>
      )}
    </div>
  );
};
