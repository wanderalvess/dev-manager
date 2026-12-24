import React, { useRef, useState } from 'react';
import { DatabaseZap, Play, RefreshCw } from 'lucide-react';
import type { RoutineItem } from '../../../../shared/types';
import { isAzureRoutineName } from '../../utils/routinesPageUtils';
import { buildLaunchTrail, launchHelp, type LaunchAction, type TrailInput } from '../../utils/launchTrail';
import { LaunchHelpPanel, LaunchTrail } from './LaunchTrail';
import type { CcwModalTab } from '../../utils/ccwModalUtils';
import { CcwRoutinePanel } from '../ccw/CcwRoutinePanel';
import { DETAIL_CLASS, PRIMARY_CLASS, SECONDARY_CLASS, Segmented } from './areaUi';

interface RoutineDetailProps {
  routine: RoutineItem;
  appPath: string;
  /** O que se sabe da abertura desta rotina */
  launch: Omit<TrailInput, 'fileName'>;
  /** Ações do "Como resolver" que saem do detalhe */
  onLaunchAction: (action: Exclude<LaunchAction, 'version'>, routine: RoutineItem) => void;
  onLaunch: (routine: RoutineItem) => void;
  onInspect: (routine: RoutineItem) => void;
  /** A pasta mudou (instalou ou restaurou): reler. */
  onChanged: () => void;
  onBusyChange: (busy: boolean) => void;
  onNavigateToSettings?: () => void;
}

type Source = Extract<CcwModalTab, 'download' | 'azure' | 'file' | 'rollback'>;

const SOURCES: { id: Source; label: string }[] = [
  { id: 'download', label: 'CCW' },
  { id: 'azure', label: 'Azure' },
  { id: 'file', label: 'Arquivo' },
  { id: 'rollback', label: 'Histórico' }
];

/** Uma rotina: abrir, conferir o que exige do banco e trocar a versão pelas mesmas telas da janela de download. */
export const RoutineDetail: React.FC<RoutineDetailProps> = ({ routine, appPath, launch, onLaunchAction, onLaunch, onInspect, onChanged, onBusyChange, onNavigateToSettings }) => {
  // A origem só consulta a rede depois de escolhida: passear pela lista não dispara chamadas
  const [source, setSource] = useState<Source | null>(null);
  const [busy, setBusy] = useState(false);
  const versionRef = useRef<HTMLElement>(null);
  const running = launch.phase !== 'idle';
  const trail: TrailInput = { ...launch, fileName: routine.name };
  const help = launchHelp(trail);
  const isPackage = /\.pc$/i.test(routine.name);
  const sources = SOURCES.filter((s) => s.id !== 'azure' || isAzureRoutineName(routine.name));

  const changeBusy = (next: boolean) => {
    setBusy(next);
    onBusyChange(next);
  };

  return (
    <div className={DETAIL_CLASS}>
      <div>
        <h2 className="font-mono text-base font-semibold break-words select-text">{routine.name}</h2>
        <p className="text-xs text-muted-foreground break-words">
          {routine.module}, {routine.fileVersion ? `versão ${routine.fileVersion}` : 'sem versão no arquivo'}, {routine.sizeMb}
          {isPackage && '. Pacote que o menu do WinThor descompacta e abre'}
        </p>
        <p className="mt-1 font-mono text-xs text-muted-foreground break-all select-text">{routine.fullPath}</p>
      </div>
      <div className="flex flex-wrap gap-2">
        <button type="button" onClick={() => onLaunch(routine)} disabled={running} className={PRIMARY_CLASS}>
          {running ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <Play className="w-3.5 h-3.5" />}
          {running ? 'Abrindo…' : 'Abrir rotina'}
        </button>
        <button type="button" onClick={() => onInspect(routine)} disabled={running} className={SECONDARY_CLASS}>
          <DatabaseZap className="w-3.5 h-3.5" /> Conferir o que exige do banco
        </button>
      </div>
      <LaunchTrail steps={buildLaunchTrail(trail)} />
      {help && (
        <LaunchHelpPanel
          help={help}
          onAction={(action) => {
            if (action !== 'version') return onLaunchAction(action, routine);
            setSource('download');
            versionRef.current?.scrollIntoView({ block: 'start' });
          }}
        />
      )}
      <section ref={versionRef} aria-label="Trocar a versão" className="@container space-y-3">
        <h3 className="font-semibold">Trocar a versão</h3>
        <Segmented<Source | ''> label="De onde" value={source ?? ''} options={sources} onChange={(v) => v && setSource(v)} disabled={busy} />
        {source ? (
          <CcwRoutinePanel activeTab={source} initialRoutineName={routine.name} appPath={appPath} onSuccess={onChanged} onBusyChange={changeBusy} onNavigateToSettings={onNavigateToSettings} />
        ) : (
          <p className="text-muted-foreground">Escolha de onde vem a versão nova. Em Histórico ficam as cópias .bak guardadas a cada troca.</p>
        )}
      </section>
    </div>
  );
};
