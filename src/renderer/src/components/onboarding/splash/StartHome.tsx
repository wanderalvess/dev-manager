import React, { useEffect, useState } from 'react';
import { ArrowRight, Moon } from 'lucide-react';
import { REST_OPTIONS, readRestMinutes, writeRestMinutes } from '../../../hooks/app/useRestMode';
import type { ChangelogHighlight } from '../../../utils/changelogUtils';
import type { StartScreenData } from './useStartScreenData';
import { SplashStartPanel } from './SplashStartPanel';
import { StartWeatherOffLink } from './StartInviteCards';
import { greeting } from './startScreenUtils';
import { heroSummary } from './startHomeUtils';

/** "Terça-feira, 3 de novembro" */
const todayLabel = (now: Date): string => {
  const s = now.toLocaleDateString('pt-BR', {
    weekday: 'long',
    day: 'numeric',
    month: 'long'
  });
  return s.charAt(0).toUpperCase() + s.slice(1);
};

/** A hora da tela, virando junto com o minuto do relógio (a tela de início pode ficar aberta um bom tempo). */
function useNow(): Date {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    const tick = () => {
      const d = new Date();
      setNow(d);
      timer = setTimeout(tick, 60000 - (d.getSeconds() * 1000 + d.getMilliseconds()) + 50);
    };
    tick();
    return () => clearTimeout(timer);
  }, []);
  return now;
}

/** Liga o modo descanso: sem mexer por N minutos, a tela de início volta sozinha e fica de tela de descanso. */
const RestModeToggle: React.FC = () => {
  const [minutes, setMinutes] = useState(readRestMinutes);
  return (
    <label className="inline-flex items-center gap-2 text-xs text-muted-foreground cursor-pointer">
      <Moon className="w-3.5 h-3.5" aria-hidden="true" />
      Descanso automático
      <select
        value={minutes}
        onChange={(e) => {
          const n = Number(e.target.value);
          setMinutes(n);
          writeRestMinutes(n);
        }}
        className="h-7 px-2 rounded-lg border border-border bg-card text-xs text-foreground cursor-pointer"
      >
        {REST_OPTIONS.map((m) => (
          <option key={m} value={m}>
            {m === 0 ? 'desligado' : `após ${m} min parado`}
          </option>
        ))}
      </select>
    </label>
  );
};

interface StartHomeProps {
  data: StartScreenData;
  news: { version: string; items: ChangelogHighlight[] } | null;
  appVersion?: string;
  /** Reaberta no meio do uso: o botão principal volta ao que a pessoa estava fazendo. */
  returning?: boolean;
  onEnter: () => void;
  onOpenTab: (tab: string) => void;
  onWhatsNew: () => void;
}

/** Tela de início de quem já usa o app: saudação com o resumo do dia, a hora, o botão de entrar e os cartões. */
export const StartHome: React.FC<StartHomeProps> = ({ data, news, appVersion, returning = false, onEnter, onOpenTab, onWhatsNew }) => {
  const now = useNow();
  const summary = heroSummary(data.jira, data.envs, now);
  const time = now.toLocaleTimeString('pt-BR', {
    hour: '2-digit',
    minute: '2-digit'
  });
  return (
    <div className="w-full flex-1 min-h-0 flex flex-col gap-3.5 sm:gap-4 2xl:gap-5 [@media(max-height:900px)]:gap-3">
      <section aria-label="Boas-vindas" className="flex flex-wrap items-end justify-between gap-x-6 gap-y-3 animate-splash-rise">
        <div className="flex flex-col gap-1.5 min-w-0">
          <p className="m-0 font-mono text-xs text-muted-foreground uppercase tracking-wider">
            {todayLabel(now)}
            {appVersion ? ` · v${appVersion}` : ''}
          </p>
          <h1 className="m-0 text-4xl sm:text-5xl lg:text-6xl 2xl:text-7xl [@media(max-height:900px)]:lg:text-5xl [@media(max-height:900px)]:2xl:text-5xl font-extrabold tracking-tighter leading-[0.95]">
            {greeting(now)}
            <span className="text-primary">.</span>
          </h1>
          {summary && <p className="m-0 text-sm sm:text-base text-muted-foreground">{summary}</p>}
        </div>
        <div className="flex items-end gap-5 sm:gap-7">
          <time
            dateTime={now.toISOString()}
            className="hidden sm:block font-mono text-3xl md:text-4xl lg:text-5xl [@media(max-height:900px)]:lg:text-4xl font-bold tabular-nums tracking-tight leading-none text-foreground/80"
          >
            {time}
          </time>
          <button
            type="button"
            autoFocus
            onClick={onEnter}
            className="group h-12 sm:h-14 px-6 sm:px-8 rounded-2xl bg-primary text-primary-foreground text-sm sm:text-base font-extrabold flex items-center gap-3 cursor-pointer transition-all shadow-lg shadow-primary/25 hover:-translate-y-0.5 hover:shadow-xl hover:shadow-primary/35"
          >
            {returning ? 'Voltar ao Hub' : 'Entrar no Hub'} <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-1" />
            <kbd className="hidden lg:inline px-1.5 py-0.5 rounded-md border border-primary-foreground/30 bg-primary-foreground/10 font-mono text-2xs font-semibold">
              {returning ? 'Esc' : 'Enter'}
            </kbd>
          </button>
        </div>
      </section>
      <SplashStartPanel data={data} news={news} onOpenTab={onOpenTab} onWhatsNew={onWhatsNew} />
      <footer className="shrink-0 flex flex-wrap items-center justify-between gap-x-6 gap-y-1.5 text-xs text-muted-foreground">
        <span className="flex flex-wrap items-center gap-x-5 gap-y-1.5">
          <RestModeToggle />
          <StartWeatherOffLink data={data} />
        </span>
        <span className="hidden sm:inline">
          <kbd className="px-1.5 py-0.5 rounded-md border border-border bg-card font-mono text-2xs">Alt+I</kbd> volta para esta tela de qualquer lugar
        </span>
      </footer>
    </div>
  );
};
