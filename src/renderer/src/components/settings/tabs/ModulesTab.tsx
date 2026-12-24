import React from 'react';
import { Star } from 'lucide-react';
import { AppSettings } from '../../../../../shared/types';
import { getEnabledModuleIds, isModuleEnabled } from '../../../../../shared/appModules';
import { NAV_THEME_GROUPS } from '../../header/headerNavConfig';
import { toggleModule } from '../../../utils/moduleVisibility';
import { Switch } from '../../ui/Switch';
import { SETTINGS_BUTTON_CLASS, SettingsCard } from '../SettingsCard';

interface ModulesTabProps {
  settings: AppSettings;
  setSettings: React.Dispatch<React.SetStateAction<AppSettings>>;
}

type NavItem = (typeof NAV_THEME_GROUPS)[number]['items'][number];

interface ModuleRowProps {
  item: NavItem;
  enabled: boolean;
  /** Última página ligada: não pode ser desligada. */
  locked: boolean;
  favorite: boolean;
  onToggle: (enabled: boolean) => void;
  onToggleFavorite: () => void;
}

const ModuleRow: React.FC<ModuleRowProps> = ({ item, enabled, locked, favorite, onToggle, onToggleFavorite }) => {
  const Icon = item.icon;
  const hint = locked ? 'Pelo menos uma página precisa ficar ligada' : `${enabled ? 'Desligar' : 'Ligar'} ${item.label}`;
  return (
    <li className="flex items-start gap-2.5 py-2">
      <Icon className={`mt-0.5 w-4 h-4 shrink-0 text-muted-foreground ${enabled ? '' : 'opacity-60'}`} aria-hidden="true" />
      <div className="min-w-0 flex-1">
        <p className={`text-[13px] font-semibold ${enabled ? 'text-foreground' : 'text-muted-foreground'}`}>
          {item.label}
          {item.shortcut && <span className="ml-2 text-xs font-normal text-muted-foreground">{item.shortcut}</span>}
        </p>
        <p className="text-xs leading-4 text-muted-foreground">{item.description}</p>
      </div>
      <button
        type="button"
        onClick={onToggleFavorite}
        disabled={!enabled}
        aria-pressed={favorite}
        aria-label={`Favoritar ${item.label}`}
        title={favorite ? 'Tirar dos favoritos' : 'Favoritar'}
        className="-my-0.5 h-6 w-6 shrink-0 rounded-md flex items-center justify-center text-muted-foreground hover:text-foreground hover:bg-muted cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring"
      >
        <Star className={`w-4 h-4 ${favorite ? 'fill-primary text-primary' : ''}`} aria-hidden="true" />
      </button>
      <Switch size="sm" checked={enabled} onChange={onToggle} label={hint} disabled={locked} />
    </li>
  );
};

export const ModulesTab: React.FC<ModulesTabProps> = ({ settings, setSettings }) => {
  const disabled = settings.disabledModules ?? [];
  const enabledCount = getEnabledModuleIds(disabled).length;
  const totalCount = NAV_THEME_GROUPS.reduce((sum, group) => sum + group.items.length, 0);

  const favorites = settings.favoriteModules ?? [];
  const toggleFavorite = (id: string) =>
    setSettings((prev) => {
      const current = prev.favoriteModules ?? [];
      return { ...prev, favoriteModules: current.includes(id) ? current.filter((f) => f !== id) : [...current, id] };
    });

  const setModule = (id: string, enabled: boolean) =>
    setSettings((prev) => ({ ...prev, disabledModules: toggleModule(prev.disabledModules ?? [], id, enabled) }));

  return (
    <SettingsCard
      id="field-modules"
      title="Módulos na barra lateral"
      description="Desligar só tira a página do menu, da busca rápida (Ctrl+K) e dos atalhos Alt+N: nada é apagado. A estrela leva para Favoritos, no topo do menu."
      actions={
        <>
          <span className="text-xs tabular-nums text-muted-foreground">
            {enabledCount} de {totalCount} ligados
          </span>
          <button
            type="button"
            disabled={disabled.length === 0}
            onClick={() => setSettings((prev) => ({ ...prev, disabledModules: [] }))}
            className={SETTINGS_BUTTON_CLASS}
          >
            Ligar todos
          </button>
        </>
      }
    >
      {/* Colunas em vez de grade: os grupos têm tamanhos diferentes, e a grade deixaria buracos embaixo dos menores */}
      <div className="columns-1 @2xl:columns-2 @5xl:columns-3 gap-8">
        {NAV_THEME_GROUPS.map((group) => (
          <section key={group.id} aria-label={group.title} className="mb-6 break-inside-avoid">
            <h4 className="border-b border-border pb-1.5 text-xs font-medium text-muted-foreground">
              {group.title}
              {group.items.every((item) => !isModuleEnabled(item.id, disabled)) && <span className="font-normal"> (fora do menu)</span>}
            </h4>
            <ul className="divide-y divide-border">
              {group.items.map((item) => {
                const enabled = isModuleEnabled(item.id, disabled);
                return (
                  <ModuleRow
                    key={item.id}
                    item={item}
                    enabled={enabled}
                    locked={enabled && enabledCount === 1}
                    favorite={favorites.includes(item.id)}
                    onToggle={(v) => setModule(item.id, v)}
                    onToggleFavorite={() => toggleFavorite(item.id)}
                  />
                );
              })}
            </ul>
          </section>
        ))}
      </div>
    </SettingsCard>
  );
};
