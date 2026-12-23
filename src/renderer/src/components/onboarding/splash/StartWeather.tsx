import React, { useState } from 'react';
import { Cloud, CloudDrizzle, CloudFog, CloudLightning, CloudRain, CloudSnow, CloudSun, RotateCw, Sun, type LucideIcon } from 'lucide-react';
import type { WeatherIcon, WeatherReport } from '../../../../../shared/weather';
import type { StartScreenData } from './useStartScreenData';
import { forecastDayLabel } from './startScreenUtils';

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

/** "Sensação 37°, umidade 38%, vento 5 km/h": o detalhe fica na dica, para o bloco continuar enxuto. */
const detailOf = (c: NonNullable<WeatherReport['current']>): string =>
  [
    c.feelsC !== undefined && `sensação ${c.feelsC}°`,
    c.humidity !== undefined && `umidade ${c.humidity}%`,
    c.windKmh !== undefined && `vento ${c.windKmh} km/h`
  ]
    .filter(Boolean)
    .join(', ');

/**
 * Clima ao lado da hora, sem moldura: agora em corpo grande e os próximos dias embaixo. "Trocar cidade" abre o campo;
 * salvar vazio desliga o clima (e o bloco some; o link para religar fica na coluna da hora).
 */
export const StartWeather: React.FC<{ data: StartScreenData }> = ({ data }) => {
  const [editing, setEditing] = useState(false);
  const [value, setValue] = useState(data.city);
  const [error, setError] = useState<string | null>(null);
  const w = data.weather;
  if (!data.city && !editing) return null;

  const save = async () => {
    const err = await data.saveCity(value);
    setError(err);
    if (!err) setEditing(false);
  };

  const changeCity = (
    <button
      type="button"
      onClick={() => {
        setValue(data.city);
        setEditing(true);
      }}
      className="self-start text-xs font-semibold text-primary hover:underline cursor-pointer"
    >
      Trocar cidade
    </button>
  );

  const Icon = w?.current ? ICONS[w.current.icon] : Cloud;
  return (
    <section aria-label="Clima" className="w-full min-h-32 flex flex-col justify-end gap-3">
      {editing ? (
        <>
          <label htmlFor="start-city" className="text-sm font-semibold">
            Sua cidade
          </label>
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
            className="w-full min-w-0 h-9 px-3 rounded-lg border border-border bg-card text-sm text-foreground"
          />
          <div className="flex gap-2">
            <button type="button" onClick={() => void save()} className="h-8 px-3 start-primary-button rounded-lg text-xs font-bold cursor-pointer">
              Salvar
            </button>
            <button
              type="button"
              onClick={() => {
                setError(null);
                setEditing(false);
              }}
              className="h-8 px-3 rounded-lg border border-border text-xs font-semibold text-muted-foreground hover:text-foreground cursor-pointer"
            >
              Cancelar
            </button>
          </div>
          {error && <p className="m-0 text-xs text-danger">{error}</p>}
          <p className="m-0 text-xs text-muted-foreground leading-relaxed">Só o nome da cidade vai para o Open-Meteo. Para desligar, apague e salve.</p>
        </>
      ) : w?.success && w.current ? (
        <>
          <div className="flex items-center gap-3 min-w-0" title={detailOf(w.current)}>
            <Icon className="w-10 h-10 shrink-0 text-primary" strokeWidth={1.6} aria-hidden="true" />
            <p className="m-0 text-4xl xl:text-5xl font-extrabold tracking-tighter leading-none tabular-nums">{w.current.tempC}°</p>
            <div className="min-w-0">
              <p className="m-0 text-sm font-bold truncate">{w.current.description}</p>
              <p className="m-0 text-xs text-muted-foreground truncate">{w.place}</p>
              <div className="flex">{changeCity}</div>
            </div>
          </div>
          {!!w.days?.length && (
            <ul className="m-0 p-0 pt-3 list-none grid grid-cols-3 gap-3 border-t border-border">
              {w.days.map((d) => {
                const DayIcon = ICONS[d.icon];
                return (
                  <li key={d.date} className="min-w-0 flex flex-col gap-0.5 text-xs">
                    <span className="font-bold">{forecastDayLabel(d.date, new Date())}</span>
                    <span className="flex items-center gap-1.5 text-muted-foreground tabular-nums whitespace-nowrap">
                      <DayIcon className="w-3.5 h-3.5 shrink-0" aria-label={d.description} />
                      {d.minC}° / {d.maxC}°
                    </span>
                    <span className="h-4 text-info tabular-nums">{d.rainChance !== undefined && d.rainChance >= 20 ? `chuva ${d.rainChance}%` : ''}</span>
                  </li>
                );
              })}
            </ul>
          )}
        </>
      ) : (
        <div className="flex items-center gap-3 text-sm text-muted-foreground">
          {data.weatherLoading ? <RotateCw className="w-4 h-4 shrink-0 animate-spin" /> : <Cloud className="w-4 h-4 shrink-0" />}
          <span className="min-w-0">{data.weatherLoading ? `Lendo o clima de ${data.city}...` : (w?.error ?? 'Clima indisponível.')}</span>
          {changeCity}
        </div>
      )}
    </section>
  );
};
