import React, { useState } from 'react';
import {
  Cloud,
  CloudDrizzle,
  CloudFog,
  CloudLightning,
  CloudRain,
  CloudSnow,
  CloudSun,
  Droplets,
  RotateCw,
  Sun,
  Thermometer,
  Wind,
  type LucideIcon
} from 'lucide-react';
import type { WeatherIcon } from '../../../../../shared/weather';
import type { StartScreenData } from './useStartScreenData';
import { forecastDayLabel } from './startScreenUtils';
import { START_CARD, START_TILE } from './startCardStyles';
import { StartCardHeader } from './StartCardHeader';

const ICONS: Record<WeatherIcon, LucideIcon> = {
  sun: Sun,
  partly: CloudSun,
  cloud: Cloud,
  fog: CloudFog,
  drizzle: CloudDrizzle,
  rain: CloudRain,
  snow: CloudSnow,
  storm: CloudLightning
};

const WeatherPill: React.FC<{ icon: LucideIcon; label: string; value: string }> = ({ icon: Icon, label, value }) => (
  <li className="px-2 py-1 rounded-full bg-muted/70 flex items-center gap-1 text-2xs leading-none text-muted-foreground tabular-nums whitespace-nowrap">
    <Icon className="w-3 h-3 text-primary" aria-hidden="true" />
    {label} <strong className="font-semibold text-foreground">{value}</strong>
  </li>
);

/** Clima da cidade em uso (a padrão ou a escolhida). "Trocar cidade" abre o campo; salvar vazio desliga o clima. */
export const SplashWeatherCard: React.FC<{
  data: StartScreenData;
  className?: string;
}> = ({ data, className = '' }) => {
  const CARD = `${START_CARD} ${className}`;
  const [editing, setEditing] = useState(false);
  const [value, setValue] = useState(data.city);
  const [error, setError] = useState<string | null>(null);
  const w = data.weather;

  const save = async () => {
    const err = await data.saveCity(value);
    setError(err);
    if (!err) setEditing(false);
  };

  if (editing) {
    return (
      <article aria-label="Clima" className={CARD}>
        <StartCardHeader icon={CloudSun} title="Clima" />
        <label htmlFor="start-city" className="text-xs sm:text-sm text-foreground">
          Sua cidade
        </label>
        <div className="flex gap-2">
          <input
            id="start-city"
            value={value}
            onChange={(e) => setValue(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.stopPropagation();
                void save();
              }
            }}
            placeholder="ex.: Goiânia"
            className="flex-1 min-w-0 h-8.5 px-3 rounded-lg border border-border bg-background text-xs sm:text-sm text-foreground"
          />
          <button
            type="button"
            onClick={() => void save()}
            className="h-8.5 px-3 start-primary-button rounded-lg text-xs font-bold cursor-pointer"
          >
            Salvar
          </button>
          <button
            type="button"
            onClick={() => {
              setError(null);
              setEditing(false);
            }}
            className="h-8.5 px-3 rounded-lg border border-border text-xs font-semibold text-muted-foreground hover:text-foreground cursor-pointer"
          >
            Cancelar
          </button>
        </div>
        {error && <p className="m-0 text-xs text-danger">{error}</p>}
        <p className="m-0 text-2xs sm:text-xs text-muted-foreground leading-relaxed">
          Só o nome da cidade vai para o Open-Meteo. Para desligar o clima, apague o campo e salve.
        </p>
      </article>
    );
  }

  const Icon = w?.current ? ICONS[w.current.icon] : Cloud;
  return (
    <article aria-label="Clima" className={CARD}>
      <StartCardHeader icon={CloudSun} title="Clima">
        <button
          type="button"
          onClick={() => {
            setValue(data.city);
            setEditing(true);
          }}
          className="shrink-0 text-xs font-semibold text-primary hover:underline cursor-pointer"
        >
          Trocar cidade
        </button>
      </StartCardHeader>
      {data.weatherLoading && !w && (
        <p className="m-0 flex items-center gap-2 text-xs sm:text-sm text-muted-foreground">
          <RotateCw className="w-4 h-4 animate-spin" /> Lendo o clima de {data.city}...
        </p>
      )}
      {w && !w.success && <p className="m-0 text-xs sm:text-sm text-muted-foreground">{w.error}</p>}
      {w?.success && w.current && (
        <>
          <div className="flex items-center gap-3">
            <Icon className="w-11 h-11 shrink-0 text-primary" strokeWidth={1.5} aria-hidden="true" />
            <p className="m-0 text-4xl font-bold tracking-tight leading-none tabular-nums">{w.current.tempC}°</p>
            <div className="min-w-0">
              <p className="m-0 text-sm font-semibold truncate">{w.current.description}</p>
              <p className="m-0 text-xs text-muted-foreground truncate">{w.place}</p>
            </div>
          </div>
          <ul className="m-0 p-0 list-none flex flex-wrap gap-1.5">
            {w.current.feelsC !== undefined && <WeatherPill icon={Thermometer} label="Sensação" value={`${w.current.feelsC}°`} />}
            {w.current.humidity !== undefined && <WeatherPill icon={Droplets} label="Umidade" value={`${w.current.humidity}%`} />}
            {w.current.windKmh !== undefined && <WeatherPill icon={Wind} label="Vento" value={`${w.current.windKmh} km/h`} />}
          </ul>
          {!!w.days?.length && (
            <ul className="m-0 p-0 list-none grid grid-cols-3 gap-2 mt-auto [@media(min-height:850px)]:flex-1 [@media(min-height:850px)]:max-h-44">
              {w.days.map((d) => {
                const DayIcon = ICONS[d.icon];
                return (
                  <li key={d.date} className={`${START_TILE} p-2.5 [@media(max-height:800px)]:p-1.5 flex flex-col items-center justify-center gap-1 [@media(min-height:850px)]:gap-2 [@media(max-height:800px)]:gap-0.5 text-center text-2xs`}>
                    <span className="font-semibold text-foreground">{forecastDayLabel(d.date, new Date())}</span>
                    <DayIcon className="w-4 h-4 [@media(min-height:850px)]:w-7 [@media(min-height:850px)]:h-7 text-muted-foreground" aria-label={d.description} />
                    <span className="text-muted-foreground tabular-nums whitespace-nowrap">
                      {d.minC}° / {d.maxC}°
                    </span>
                    {d.rainChance !== undefined && d.rainChance >= 20 && (
                      <span className="text-info text-2xs leading-tight tabular-nums">chuva {d.rainChance}%</span>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </>
      )}
    </article>
  );
};
