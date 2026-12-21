import React from 'react';
import { FolderOpen, Settings2, Square, Video, X } from 'lucide-react';
import { EVIDENCE_VIDEO_QUALITY_OPTIONS, type EvidenceVideoQuality } from '../../utils/evidenceCapture';
import type { useRdpRecording } from '../../hooks/terminalServers/useRdpRecording';

type Recording = ReturnType<typeof useRdpRecording>;

const clock = (total: number) => `${String(Math.floor(total / 60)).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}`;

const iconButton =
  'p-2 rounded-lg text-muted-foreground hover:text-foreground hover:bg-muted transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-default focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring';
const field =
  'h-8 rounded-md border border-border bg-background px-2 text-xs text-foreground focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring';

/** Gravar / Parar e o botão que abre as opções, para a barra de abas. */
export const RdpRecordButtons: React.FC<{ rec: Recording; canStart: boolean; optionsOpen: boolean; onToggleOptions: () => void }> = ({ rec, canStart, optionsOpen, onToggleOptions }) => (
  <>
    {rec.recording ? (
      <button type="button" onClick={rec.stop} className="flex items-center gap-1.5 h-8 px-2.5 mr-1 rounded-lg bg-danger text-white text-xs font-semibold cursor-pointer focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring" title="Parar a gravação e salvar">
        <Square className="w-3.5 h-3.5" aria-hidden /> Parar <span className="tabular-nums">{clock(rec.seconds)}</span>
      </button>
    ) : (
      <button type="button" className={iconButton} disabled={!canStart} onClick={() => void rec.start()} aria-label="Gravar a tela" title={canStart ? 'Grava a tela (o monitor do Hub) até você parar' : 'Abra uma sessão para gravar'}>
        <Video className="w-4 h-4" />
      </button>
    )}
    <button type="button" className={`${iconButton} ${optionsOpen ? 'bg-muted text-foreground' : ''}`} disabled={rec.recording} aria-expanded={optionsOpen} onClick={onToggleOptions} aria-label="Opções da gravação" title="Opções da gravação: onde salvar e qualidade">
      <Settings2 className="w-4 h-4" />
    </button>
  </>
);

/**
 * Faixa abaixo da barra de abas: opções de gravação e o aviso do resultado. Fica na página (e não num menu flutuante)
 * porque a sessão é uma janela do Windows sobre a área abaixo da barra: o que flutuasse ali ficaria escondido atrás dela.
 */
export const RdpRecordingStrip: React.FC<{ rec: Recording; optionsOpen: boolean }> = ({ rec, optionsOpen }) => {
  const showOptions = optionsOpen && !rec.recording;
  if (!showOptions && !rec.notice) return null;
  return (
    <div className="shrink-0 flex flex-wrap items-center gap-x-4 gap-y-2 px-3 py-2 border-b border-border bg-muted/40 text-xs">
      {showOptions && (
        <>
          <label className="flex items-center gap-2 text-muted-foreground">
            Salvar em
            <select className={`${field} max-w-64`} value={rec.target} onChange={(e) => rec.setTarget(e.target.value)}>
              <option value="folder">Pasta de gravações do Hub</option>
              {rec.evidences.map((e) => (
                <option key={e.id} value={e.id}>
                  Evidência: {e.title || e.task}
                </option>
              ))}
            </select>
          </label>
          <label className="flex items-center gap-2 text-muted-foreground">
            Qualidade
            <select className={field} value={rec.quality} onChange={(e) => rec.setQuality(e.target.value as EvidenceVideoQuality)}>
              {EVIDENCE_VIDEO_QUALITY_OPTIONS.map((o) => (
                <option key={o.value} value={o.value}>
                  {o.label}
                </option>
              ))}
            </select>
          </label>
          <button type="button" onClick={rec.openFolder} className="flex items-center gap-1.5 text-primary hover:underline cursor-pointer">
            <FolderOpen className="w-3.5 h-3.5" aria-hidden /> Abrir pasta
          </button>
          <span className="text-muted-foreground">Grava o monitor inteiro em que o Hub está, não só esta aba.</span>
        </>
      )}
      {rec.notice && (
        <span role={rec.notice.kind === 'error' ? 'alert' : 'status'} className={`flex items-center gap-2 font-medium ${rec.notice.kind === 'error' ? 'text-danger' : 'text-success'}`}>
          {rec.notice.text}
          {rec.notice.file && (
            <button type="button" onClick={rec.openFolder} className="text-primary hover:underline cursor-pointer font-medium">
              Abrir pasta
            </button>
          )}
          <button type="button" onClick={rec.dismissNotice} aria-label="Dispensar aviso" className="p-0.5 rounded text-muted-foreground hover:text-foreground cursor-pointer">
            <X className="w-3 h-3" />
          </button>
        </span>
      )}
    </div>
  );
};
