import React, { useEffect, useState } from 'react';
import { ArrowRight, Moon } from 'lucide-react';
import { AppLogo } from '../../AppLogo';
import { REST_OPTIONS, readRestMinutes, writeRestMinutes } from '../../../hooks/app/useRestMode';
import type { ChangelogHighlight } from '../../../utils/changelogUtils';
import type { StartScreenData } from './useStartScreenData';
import { FeedbackAsk } from '../../feedback/FeedbackAsk';
import { SplashStartPanel } from './SplashStartPanel';
import { StartBaselineAsk } from './StartBaselineAsk';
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

const KBD = 'px-1.5 py-0.5 rounded-md border border-border bg-card font-mono text-2xs';

/**
 * Tela de início de quem já usa o app. Em janela larga (90rem, 1440px, ou mais) são dois planos: à esquerda o palco, com a
 * marca, a hora, a saudação com o resumo do dia e o botão de entrar; à direita o painel com os cartões. Em janela
 * menor o palco vira uma faixa em cima do painel. O palco entra em sequência e o painel inteiro entra de uma vez só
 * (uma camada animada em vez de seis cartões), para a troca com a abertura continuar fluida.
 */
export const StartHome: React.FC<StartHomeProps> = ({ data, news, appVersion, returning = false, onEnter, onOpenTab, onWhatsNew }) => {
  const now = useNow();
  const summary = heroSummary(data.jira, data.envs, now);
  const time = now.toLocaleTimeString('pt-BR', {
    hour: '2-digit',
    minute: '2-digit'
  });
  return (
    <div className="w-full flex-1 min-h-0 flex flex-col gap-4 [@media(max-height:900px)]:gap-3 min-[90rem]:grid min-[90rem]:grid-cols-[21rem_minmax(0,1fr)] min-[90rem]:grid-rows-[minmax(0,1fr)_auto] min-[90rem]:gap-x-10 2xl:grid-cols-[24rem_minmax(0,1fr)] 2xl:gap-x-14">
      <section
        aria-label="Boas-vindas"
        className="min-w-0 flex flex-col gap-4 min-[90rem]:gap-0 min-[90rem]:col-start-1 min-[90rem]:row-start-1 min-[90rem]:pl-3 min-[90rem]:pt-2"
      >
        <p className="m-0 flex items-center gap-2.5 font-mono text-xs text-muted-foreground animate-splash-rise">
          <AppLogo size="xs" />
          <span>
            <strong className="font-bold text-foreground">HUB MANAGER</strong>
            {appVersion ? ` · v${appVersion}` : ''}
          </span>
        </p>
        <div className="flex flex-wrap items-end justify-between gap-x-8 gap-y-4 min-[90rem]:my-auto min-[90rem]:flex-col min-[90rem]:flex-nowrap min-[90rem]:items-start min-[90rem]:justify-center min-[90rem]:gap-y-9">
          <div className="flex flex-col gap-2 min-[90rem]:gap-4 min-w-0">
            <p className="m-0 font-mono text-xs text-muted-foreground uppercase tracking-wider animate-splash-rise [animation-delay:60ms]">
              {todayLabel(now)}
            </p>
            <time
              dateTime={now.toISOString()}
              className="hidden min-[90rem]:block font-mono text-8xl 2xl:text-9xl [@media(max-height:900px)]:text-7xl font-bold tabular-nums tracking-tighter leading-[0.85] animate-splash-rise [animation-delay:120ms]"
            >
              {time}
            </time>
            <h1 className="m-0 text-4xl sm:text-5xl 2xl:text-6xl [@media(max-height:900px)]:sm:text-4xl font-extrabold tracking-tighter leading-[0.95] animate-splash-rise [animation-delay:180ms]">
              {greeting(now)}
              <span className="text-primary">.</span>
            </h1>
            {summary && (
              <p className="m-0 max-w-md text-sm sm:text-base leading-relaxed text-muted-foreground animate-splash-rise [animation-delay:240ms]">{summary}</p>
            )}
          </div>
          <div className="flex items-end gap-5 sm:gap-7 animate-splash-rise [animation-delay:300ms]">
            <time
              dateTime={now.toISOString()}
              className="hidden sm:block min-[90rem]:hidden font-mono text-4xl lg:text-5xl font-bold tabular-nums tracking-tight leading-none"
            >
              {time}
            </time>
            <button
              type="button"
              autoFocus
              onClick={onEnter}
              className="group shrink-0 whitespace-nowrap h-12 sm:h-14 px-6 sm:px-8 rounded-2xl bg-primary text-primary-foreground text-sm sm:text-base font-extrabold flex items-center gap-3 cursor-pointer transition-[transform,box-shadow] shadow-lg shadow-primary/25 hover:-translate-y-0.5 hover:shadow-xl hover:shadow-primary/35"
            >
              {returning ? 'Voltar ao Hub' : 'Entrar no Hub'} <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-1" />
              <kbd className="hidden lg:inline px-1.5 py-0.5 rounded-md border border-primary-foreground/30 bg-primary-foreground/10 font-mono text-2xs font-semibold">
                {returning ? 'Esc' : 'Enter'}
              </kbd>
            </button>
          </div>
        </div>
      </section>
      <div className="flex-1 min-w-0 min-h-0 flex flex-col animate-start-panel min-[90rem]:col-start-2 min-[90rem]:row-start-1 min-[90rem]:row-span-2">
        <SplashStartPanel data={data} news={news} onOpenTab={onOpenTab} onWhatsNew={onWhatsNew} />
      </div>
      <footer className="shrink-0 flex flex-wrap items-center justify-between gap-x-6 gap-y-2 text-xs text-muted-foreground animate-splash-rise [animation-delay:360ms] min-[90rem]:col-start-1 min-[90rem]:row-start-2 min-[90rem]:flex-col min-[90rem]:items-start min-[90rem]:pl-3 min-[90rem]:pb-1">
        <span className="flex flex-wrap items-center gap-x-5 gap-y-2">
          <RestModeToggle />
          <StartWeatherOffLink data={data} />
          <FeedbackAsk />
          <StartBaselineAsk />
        </span>
        <span className="hidden sm:inline">
          <kbd className={KBD}>Alt+I</kbd> volta para esta tela de qualquer lugar
        </span>
      </footer>
    </div>
  );
};
