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
import './startHome.css';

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
    <label className="w-full flex items-center gap-1.5 text-xs text-muted-foreground whitespace-nowrap cursor-pointer">
      <Moon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
      Descanso automático
      <select
        value={minutes}
        onChange={(e) => {
          const n = Number(e.target.value);
          setMinutes(n);
          writeRestMinutes(n);
        }}
        className="ml-auto min-w-0 h-7 px-1.5 rounded-lg border border-border bg-card text-2xs text-foreground tabular-nums cursor-pointer"
      >
        {REST_OPTIONS.map((m) => (
          <option key={m} value={m}>
            {m === 0 ? 'desligado' : `após ${m} min`}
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

const KBD = 'px-1.5 py-0.5 rounded-md border border-border bg-card/80 font-mono text-2xs';

/**
 * Tela de início de quem já usa o app: à esquerda a barra fixa, com a hora, a saudação com o resumo do dia, o botão de
 * entrar e o descanso; à direita os cartões. Em janela estreita (menos de 60rem) a barra vira uma faixa em cima. A barra
 * entra em sequência e o painel inteiro de uma vez só, para a troca com a abertura continuar fluida.
 */
export const StartHome: React.FC<StartHomeProps> = ({ data, news, appVersion, returning = false, onEnter, onOpenTab, onWhatsNew }) => {
  const now = useNow();
  const summary = heroSummary(data.jira, data.envs, now);
  const time = now.toLocaleTimeString('pt-BR', {
    hour: '2-digit',
    minute: '2-digit'
  });
  return (
    <div className="start-home w-full flex-1 min-h-0 flex flex-col min-[60rem]:flex-row gap-5 xl:gap-6">
      <aside
        aria-label="Boas-vindas"
        className="shrink-0 min-w-0 min-[60rem]:w-[268px] 2xl:w-[288px] px-1 -mx-1 min-[60rem]:pb-4 min-[60rem]:-mb-4 min-[60rem]:min-h-0 min-[60rem]:overflow-y-auto flex flex-col gap-5 [@media(max-height:800px)]:gap-3"
      >
        <div className="shrink-0 flex items-center gap-2.5 animate-splash-rise">
          <AppLogo size="xs" />
          <strong className="text-xs font-bold tracking-wide">HUB MANAGER</strong>
          {appVersion && (
            <span className="ml-auto px-2 py-1 rounded-full bg-primary/10 text-primary text-2xs font-semibold leading-none tabular-nums">v{appVersion}</span>
          )}
        </div>
        <section className="shrink-0 my-auto flex flex-col gap-3">
          <p className="m-0 text-2xs font-semibold text-muted-foreground uppercase tracking-wider animate-splash-rise [animation-delay:60ms]">
            {todayLabel(now)}
          </p>
          <time
            dateTime={now.toISOString()}
            className="text-6xl font-bold tabular-nums tracking-tight leading-none animate-splash-rise [animation-delay:120ms]"
          >
            {time}
          </time>
          <h1 className="m-0 text-3xl font-bold tracking-tight leading-none animate-splash-rise [animation-delay:180ms]">
            {greeting(now)}
            <span className="text-primary">.</span>
          </h1>
          {summary && (
            <p className="m-0 text-sm leading-relaxed text-muted-foreground animate-splash-rise [animation-delay:240ms]">{summary}</p>
          )}
          <button
            type="button"
            autoFocus
            onClick={onEnter}
            className="start-primary-button group mt-2 w-full h-12 px-4 rounded-xl text-sm font-semibold flex items-center gap-2 cursor-pointer transition-colors shadow-md shadow-primary/20 animate-splash-rise [animation-delay:300ms]"
          >
            {returning ? 'Voltar ao Hub' : 'Entrar no Hub'} <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-1" />
            <kbd className="ml-auto px-1.5 py-0.5 rounded-md border border-primary-foreground/30 bg-primary-foreground/10 font-mono text-2xs font-semibold">
              {returning ? 'Esc' : 'Enter'}
            </kbd>
          </button>
        </section>
        <footer className="shrink-0 flex flex-col items-start gap-3 [@media(max-height:800px)]:gap-2 text-xs text-muted-foreground animate-splash-rise [animation-delay:360ms]">
          <RestModeToggle />
          <StartWeatherOffLink data={data} />
          <FeedbackAsk />
          <StartBaselineAsk />
          <span className="text-2xs py-0.5">
            <kbd className={KBD}>Alt+I</kbd> volta para esta tela
          </span>
        </footer>
      </aside>
      <div className="flex-1 min-w-0 min-h-0 flex flex-col animate-start-panel">
        <SplashStartPanel data={data} news={news} onOpenTab={onOpenTab} onWhatsNew={onWhatsNew} />
      </div>
    </div>
  );
};
