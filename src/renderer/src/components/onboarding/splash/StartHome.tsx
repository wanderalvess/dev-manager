import React, { useEffect, useState } from 'react';
import { ArrowRight, Moon } from 'lucide-react';
import { AppLogo } from '../../AppLogo';
import { REST_OPTIONS, readRestMinutes, writeRestMinutes } from '../../../hooks/app/useRestMode';
import type { ChangelogHighlight } from '../../../utils/changelogUtils';
import type { StartScreenData } from './useStartScreenData';
import { FeedbackAsk } from '../../feedback/FeedbackAsk';
import { SplashStartPanel } from './SplashStartPanel';
import { StartBaselineAsk } from './StartBaselineAsk';
import { StartHive } from './StartHive';
import { StartWeather } from './StartWeather';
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
    <label className="flex items-center gap-2 text-xs text-muted-foreground whitespace-nowrap cursor-pointer">
      <Moon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
      Descanso automático
      <select
        value={minutes}
        onChange={(e) => {
          const n = Number(e.target.value);
          setMinutes(n);
          writeRestMinutes(n);
        }}
        className="min-w-0 h-7 px-1.5 rounded-lg border border-border bg-card text-2xs text-foreground tabular-nums cursor-pointer"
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
  /** A abertura ainda está por cima: a colmeia dela pousa na desta tela */
  handoff?: boolean;
  onEnter: () => void;
  onOpenTab: (tab: string) => void;
  onWhatsNew: () => void;
}

const KBD = 'px-1.5 py-0.5 rounded-md border border-border bg-card font-mono text-2xs';

/**
 * Tela de início de quem já usa o app, na linguagem da abertura. À esquerda a cena: a colmeia de atalhos em cima e, embaixo,
 * a hora em corpo grande com a saudação e o botão de entrar, e o clima ao lado. À direita um painel só com o dia. Em janela
 * estreita (menos de 75rem) a colmeia dá lugar a uma lista no painel; abaixo de 60rem a coluna vira uma faixa em cima.
 */
export const StartHome: React.FC<StartHomeProps> = ({
  data,
  news,
  appVersion,
  returning = false,
  handoff = false,
  onEnter,
  onOpenTab,
  onWhatsNew
}) => {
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
        className="shrink-0 min-w-0 min-[60rem]:w-[272px] min-[75rem]:w-[49%] px-1 -mx-1 pb-1.5 min-[75rem]:pl-6 min-[60rem]:min-h-0 min-[60rem]:overflow-y-auto flex flex-col gap-4 [@media(max-height:800px)]:gap-2"
      >
        <div className="shrink-0 flex flex-wrap items-center gap-x-2.5 gap-y-2 animate-splash-rise">
          <AppLogo size="xs" />
          <strong className="text-sm font-bold tracking-tight">Hub Manager</strong>
          {appVersion && <span className="text-xs text-muted-foreground tabular-nums">Versão {appVersion}</span>}
          <div className="ml-auto">
            <RestModeToggle />
          </div>
        </div>
        <div className="hidden min-[75rem]:block flex-1 min-h-52">
          <StartHive data={data} returning={returning} handoff={handoff} onEnter={onEnter} onOpenTab={onOpenTab} />
        </div>
        <div className="shrink-0 my-auto min-[75rem]:my-0 grid grid-cols-1 min-[75rem]:grid-cols-[minmax(0,1fr)_minmax(0,0.92fr)] gap-x-10 gap-y-5 items-end">
          <section className="min-w-0 flex flex-col">
            <p className="m-0 text-sm xl:text-base font-medium text-muted-foreground animate-splash-rise [animation-delay:60ms]">{todayLabel(now)}</p>
            <time
              dateTime={now.toISOString()}
              className="start-clock mt-3 -ml-1 font-extrabold tabular-nums animate-splash-rise [animation-delay:120ms]"
            >
              {time}
            </time>
            <h1 className="m-0 mt-4 [@media(max-height:800px)]:mt-2.5 text-3xl xl:text-4xl font-bold tracking-tight leading-none animate-splash-rise [animation-delay:180ms]">
              {greeting(now)}
            </h1>
            {/* A altura fica reservada: a frase chega depois dos dados e não pode empurrar a colmeia */}
            <p className="m-0 mt-2.5 min-[75rem]:min-h-11 text-sm leading-snug text-muted-foreground animate-splash-rise [animation-delay:240ms]">{summary}</p>
            <button
              type="button"
              autoFocus
              onClick={onEnter}
              className="start-primary-button group mt-4 [@media(max-height:800px)]:mt-2.5 w-full max-w-86 h-14 [@media(max-height:800px)]:h-12 px-5 rounded-2xl text-base font-bold flex items-center gap-2 cursor-pointer transition-colors animate-splash-rise [animation-delay:300ms]"
            >
              {returning ? 'Voltar ao Hub' : 'Entrar no Hub'} <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-1" />
              <kbd className="ml-auto px-1.5 py-0.5 rounded-md border border-primary-foreground/30 bg-primary-foreground/10 font-mono text-2xs font-semibold">
                {returning ? 'Esc' : 'Enter'}
              </kbd>
            </button>
            <span className="mt-3 [@media(max-height:800px)]:mt-2 text-2xs text-muted-foreground animate-splash-rise [animation-delay:360ms]">
              <kbd className={KBD}>Alt+I</kbd> volta para esta tela
            </span>
          </section>
          <div className="min-w-0 flex flex-col items-start gap-3 text-xs text-muted-foreground animate-splash-rise [animation-delay:360ms]">
            <FeedbackAsk />
            <StartBaselineAsk />
            <StartWeatherOffLink data={data} />
            <StartWeather data={data} />
          </div>
        </div>
      </aside>
      <div className="shrink-0 min-[60rem]:shrink min-[60rem]:flex-1 min-w-0 min-h-0 flex flex-col animate-start-panel">
        <SplashStartPanel data={data} news={news} onOpenTab={onOpenTab} onWhatsNew={onWhatsNew} />
      </div>
    </div>
  );
};
