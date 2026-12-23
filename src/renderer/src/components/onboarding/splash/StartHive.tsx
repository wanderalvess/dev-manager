import React from 'react';
import { ArrowRight } from 'lucide-react';
import { ISO_PITCH_EM, IsoCube, IsoLattice } from './IsoCube';
import { HIVE_SLOTS, cubeBox, labelPosition, wireStyle } from './hiveGeometry';
import { hiveShortcuts } from './startHomeUtils';
import { shortcutDetail, shortcutIcon } from './startShortcutMeta';
import type { StartScreenData } from './useStartScreenData';
import './startHive.css';

interface StartHiveProps {
  data: StartScreenData;
  returning: boolean;
  /** A abertura ainda está por cima: a colmeia dela pousa aqui, então esta só aparece quando ela chega */
  handoff: boolean;
  onEnter: () => void;
  onOpenTab: (tab: string) => void;
}

/**
 * A colmeia da abertura, na tela de início, como atalho: o cubo do centro entra no Hub e os seis em volta são os módulos
 * mais usados na semana (na cor do tema) completados com sugestões (vagas em branco). Cada um abre a sua aba, pelo cubo
 * ou pelo nome. A escala sai do tamanho do espaço (startHive.css); o ponto `data-hive-target` é onde a abertura pousa.
 */
export const StartHive: React.FC<StartHiveProps> = ({ data, returning, handoff, onEnter, onOpenTab }) => {
  const items = hiveShortcuts(data.week?.summary ?? null, data.disabledModules, data.userRole);
  const slots = HIVE_SLOTS.slice(0, items.length);
  return (
    <nav aria-label="Atalhos da semana" className={`start-hive relative w-full h-full ${handoff ? 'is-handoff' : ''}`}>
      <div aria-hidden="true" className="start-hive-backdrop pointer-events-none absolute inset-0 overflow-hidden">
        <div className="start-hive-anchor absolute left-1/2 top-1/2 w-0 h-0">
          <IsoLattice cols={12} rows={8} centered />
        </div>
      </div>
      <div data-hive-target className="start-hive-anchor absolute left-1/2 top-1/2 w-0 h-0">
        {slots.map((slot, i) => (
          <span
            key={`wire-${items[i].tab}`}
            aria-hidden="true"
            className={`start-hive-piece start-hive-wire ${items[i].runs > 0 ? 'is-on' : ''}`}
            style={{ ...wireStyle(slot), width: `${ISO_PITCH_EM}em` }}
          />
        ))}
        {slots.map((slot, i) => {
          const item = items[i];
          const left = slot.side === 'left';
          const detail = shortcutDetail(item);
          return (
            <div key={item.tab} className="group contents">
              <div className="start-hive-piece absolute" style={cubeBox(slot.x, slot.y)}>
                <button
                  type="button"
                  onClick={() => onOpenTab(item.tab)}
                  aria-label={`Abrir ${item.label}: ${detail}`}
                  title={`Abrir ${item.label}`}
                  className="start-hive-cube block w-full h-full cursor-pointer rounded-lg"
                >
                  <IsoCube tone={item.runs > 0 ? 'primary' : 'ghost'} glyph={shortcutIcon(item.tab)} className="w-full h-full" />
                </button>
              </div>
              <div aria-hidden="true" className="start-hive-label absolute -translate-y-1/2" style={labelPosition(slot)}>
                <button
                  type="button"
                  tabIndex={-1}
                  onClick={() => onOpenTab(item.tab)}
                  className={`flex items-center cursor-pointer ${left ? 'flex-row-reverse' : ''}`}
                >
                  <span className={`start-hive-leader ${item.runs > 0 ? 'is-on' : ''}`} />
                  <span className={`start-hive-text flex flex-col gap-0.5 ${left ? 'items-end text-right pr-2.5' : 'items-start text-left pl-2.5'}`}>
                    <span className="text-sm font-bold leading-tight tracking-tight text-foreground group-hover:text-primary">{item.label}</span>
                    <span className="text-xs leading-tight text-muted-foreground">{detail}</span>
                  </span>
                </button>
              </div>
            </div>
          );
        })}
        <div className="start-hive-piece absolute" style={cubeBox(0, 0)}>
          <button
            type="button"
            tabIndex={-1}
            aria-hidden="true"
            onClick={onEnter}
            title={returning ? 'Voltar ao Hub' : 'Entrar no Hub'}
            className="start-hive-cube block w-full h-full cursor-pointer"
          >
            <IsoCube tone="core" glyph={ArrowRight} className="w-full h-full" />
          </button>
        </div>
      </div>
    </nav>
  );
};
