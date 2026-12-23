import React from 'react';
import { Plus, Server } from 'lucide-react';
import type { InfrEnvironment } from '../../../../../shared/infrWinthorVersion';
import { ENV_STATE_LABEL, envState, type EnvState } from './startScreenUtils';
import type { StartScreenData } from './useStartScreenData';
import { START_CARD, START_ROW } from './startCardStyles';
import { StartCardHeader } from './StartCardHeader';
import { EnvTower, type EnvTowerLevel } from './StartEnvTower';

const STATE_TEXT: Record<EnvState, string> = {
  up: 'text-success',
  partial: 'text-warning',
  down: 'text-muted-foreground'
};
const STATE_PILL: Record<EnvState, string> = {
  up: 'bg-success/15 text-success',
  partial: 'bg-warning/15 text-warning',
  down: 'bg-muted text-muted-foreground'
};

const EMPTY_TOWER: readonly EnvTowerLevel[] = [
  { label: 'WSH', on: false },
  { label: 'WTA', on: false },
  { label: 'ORA', on: false }
];

/** Os containers de um ambiente, de cima para baixo na torre; o que o ambiente não tem fica de fora. */
const containersOf = (e: InfrEnvironment): { label: string; state: string }[] =>
  [
    { label: 'WSH', state: e.wsh?.state ?? '' },
    { label: 'WTA', state: e.wta?.state ?? '' },
    { label: 'ORA', state: e.oracle?.state ?? '' }
  ].filter((c) => !!c.state);

const towerLevels = (e: InfrEnvironment): EnvTowerLevel[] => containersOf(e).map((c) => ({ label: c.label, on: c.state === 'running' }));

const containerText = (state: string): string => (state === 'running' ? 'rodando' : state === 'exited' ? 'parado' : state);

/** Um ou dois ambientes: a torre grande, com cada container escrito ao lado. */
const EnvDetail: React.FC<{ env: InfrEnvironment; single: boolean }> = ({ env, single }) => {
  const state = envState(env);
  return (
    <li className="flex items-center gap-5 min-w-0">
      <EnvTower levels={towerLevels(env)} className={single ? 'h-28 [@media(max-height:800px)]:h-20' : 'h-20 [@media(max-height:800px)]:h-14'} />
      <div className="min-w-0 flex flex-col gap-2 [@media(max-height:800px)]:gap-1">
        <div className="flex items-center gap-2.5 min-w-0">
          <span className="font-mono text-xl font-bold truncate">{env.name}</span>
          <span className={`shrink-0 px-2.5 py-1 rounded-full text-2xs font-bold leading-none ${STATE_PILL[state]}`}>{ENV_STATE_LABEL[state]}</span>
        </div>
        <ul className={`m-0 p-0 list-none flex text-xs ${single ? 'flex-col gap-1' : 'flex-wrap gap-x-3'}`}>
          {containersOf(env).map((c) => (
            <li key={c.label} className="flex items-center gap-2">
              <span aria-hidden="true" className={`w-2 h-2 rounded-full ${c.state === 'running' ? 'bg-success' : 'bg-muted-foreground/40'}`} />
              <span className="font-mono font-bold">{c.label}</span>
              <span className={c.state === 'running' ? 'text-success' : 'text-muted-foreground'}>{containerText(c.state)}</span>
            </li>
          ))}
        </ul>
      </div>
    </li>
  );
};

export const StartEnvCard: React.FC<{
  data: StartScreenData;
  onOpenTab?: (tab: string) => void;
  className?: string;
}> = ({ data, onOpenTab, className = '' }) => {
  const envs = data.envs ?? [];
  const canCreate = !!onOpenTab && !data.disabledModules.includes('winthor');
  const upCount = envs.filter((e) => envState(e) === 'up').length;
  return (
    <article aria-label="Ambientes WinThor" className={`${START_CARD} ${className}`}>
      <StartCardHeader icon={Server} title="Ambientes">
        {envs.length > 0 && (
          <span className="shrink-0 text-2xs text-muted-foreground tabular-nums">
            <strong className="text-foreground">{upCount}</strong> de {envs.length} no ar
          </span>
        )}
      </StartCardHeader>
      {data.envs === null ? (
        <p className="m-0 text-xs sm:text-sm text-muted-foreground">Procurando na distro WSL...</p>
      ) : envs.length === 0 ? (
        <div className="flex-1 min-h-0 flex flex-col items-center justify-center gap-1.5 text-center rounded-xl border border-dashed border-border bg-muted/40 p-4 [@media(max-height:800px)]:p-2">
          <EnvTower levels={EMPTY_TOWER} className="h-14 [@media(max-height:800px)]:h-8" />
          <p className="m-0 mt-1 text-sm font-semibold">Nenhum ambiente por aqui</p>
          <p className="m-0 text-xs text-muted-foreground leading-relaxed [@media(max-height:800px)]:hidden">Sem WinThor nesta máquina, ou o WSL está desligado.</p>
          {canCreate && (
            <button
              type="button"
              onClick={() => onOpenTab?.('winthor')}
              className="mt-1.5 h-8 px-3 rounded-lg border border-primary/30 bg-card text-xs font-semibold text-primary flex items-center gap-1.5 cursor-pointer transition-colors hover:bg-primary/10"
            >
              <Plus className="w-3.5 h-3.5" aria-hidden="true" /> Criar um ambiente
            </button>
          )}
        </div>
      ) : envs.length <= 2 ? (
        <ul className="m-0 p-0 list-none flex-1 min-h-0 flex flex-col justify-center gap-4 [@media(max-height:800px)]:gap-2">
          {envs.map((e) => (
            <EnvDetail key={e.name} env={e} single={envs.length === 1} />
          ))}
        </ul>
      ) : (
        <ul className="m-0 p-0 list-none flex flex-col gap-1.5 min-w-0">
          {envs.slice(0, 4).map((e) => {
            const state = envState(e);
            return (
              <li key={e.name} className={`${START_ROW} min-h-13 [@media(max-height:800px)]:min-h-11`}>
                <EnvTower levels={towerLevels(e)} className="h-10 [@media(max-height:800px)]:h-8" />
                <span className="font-mono text-sm font-bold truncate">{e.name}</span>
                <span className={`ml-auto text-2xs font-semibold shrink-0 ${STATE_TEXT[state]}`}>{ENV_STATE_LABEL[state]}</span>
              </li>
            );
          })}
          {envs.length > 4 && <li className="text-2xs text-muted-foreground px-1">+{envs.length - 4} mais</li>}
        </ul>
      )}
      {envs.length > 0 && (
        <p className="m-0 mt-auto text-xs text-muted-foreground [@media(max-height:800px)]:hidden">Um andar por container: verde quando está rodando.</p>
      )}
    </article>
  );
};
