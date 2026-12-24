import React, { useCallback, useEffect, useState } from 'react';
import { Container, Monitor, RefreshCw, Terminal } from 'lucide-react';
import type { AppSettings, WslDistroInfo } from '../../../../../shared/types';
import { apiBridge } from '../../../services/apiBridge';
import { getAppPage } from '../../../utils/appPages';
import { IconButton } from '../../ui/IconButton';
import { SETTINGS_INPUT_CLASS, SettingsCard, SettingsField } from '../SettingsCard';

interface KarafWslSectionProps {
  settings: AppSettings;
  setSettings: React.Dispatch<React.SetStateAction<AppSettings>>;
}

type KarafRuntime = NonNullable<AppSettings['karafEnvironment']>;

const RUNTIMES: { id: KarafRuntime; label: string; icon: React.ReactNode }[] = [
  { id: 'local', label: 'Windows', icon: <Monitor className="w-3.5 h-3.5" /> },
  { id: 'wsl', label: 'WSL 2', icon: <Terminal className="w-3.5 h-3.5" /> },
  { id: 'docker', label: 'Container', icon: <Container className="w-3.5 h-3.5" /> }
];

const DISTRO_STATE: Record<string, string> = { Running: 'em execução', Stopped: 'parada' };

/** Distribuição do WSL onde o Karaf está. O Hub lista as instaladas, mas só grava a que a pessoa escolher. */
const WslDistroField: React.FC<KarafWslSectionProps> = ({ settings, setSettings }) => {
  const [distros, setDistros] = useState<WslDistroInfo[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      setDistros((await apiBridge.listWslDistros()) || []);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const saved = settings.karafWslDistro || '';
  const setDistro = (karafWslDistro: string) => setSettings((prev) => ({ ...prev, karafWslDistro }));
  const found = distros ?? [];

  return (
    <div className="space-y-1.5">
      <SettingsField
        label="Distribuição do WSL"
        htmlFor="karaf-wsl-distro"
        hint={
          <>
            A pasta do Karaf pode ser do Linux (<code className="font-mono">/home/...</code>) ou de rede (
            <code className="font-mono">\\wsl.localhost\...</code>).
          </>
        }
      >
        <div className="flex items-center gap-2">
          {found.length > 0 ? (
            <select id="karaf-wsl-distro" value={saved} onChange={(e) => setDistro(e.target.value)} className={SETTINGS_INPUT_CLASS}>
              <option value="">Escolha a distribuição</option>
              {saved && !found.some((d) => d.name === saved) && <option value={saved}>{saved} (não encontrada)</option>}
              {found.map((d) => (
                <option key={d.name} value={d.name}>
                  {d.name} ({DISTRO_STATE[d.state] ?? d.state}
                  {d.isDefault ? ', padrão' : ''})
                </option>
              ))}
            </select>
          ) : (
            <input
              id="karaf-wsl-distro"
              value={saved}
              onChange={(e) => setDistro(e.target.value)}
              className={SETTINGS_INPUT_CLASS}
              placeholder="Ex: Ubuntu"
            />
          )}
          <IconButton
            label="Listar as distribuições de novo"
            icon={<RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />}
            disabled={loading}
            onClick={() => void load()}
          />
        </div>
      </SettingsField>
      {error ? (
        <p role="alert" className="text-xs text-danger">
          Não foi possível listar as distribuições: {error}
        </p>
      ) : (
        distros?.length === 0 && (
          <p className="text-xs text-warning">Nenhuma distribuição encontrada. Confira se o WSL está instalado ou digite o nome.</p>
        )
      )}
    </div>
  );
};

/** Onde o Karaf roda: direto no Windows, numa distribuição do WSL 2 ou num container Docker (o WTA do INFR-Docker). */
export const KarafWslSection: React.FC<KarafWslSectionProps> = ({ settings, setSettings }) => {
  const runtime: KarafRuntime = settings.karafEnvironment ?? 'local';
  const active = settings.activeEnvironment?.trim();

  return (
    <SettingsCard
      id="field-karafWsl"
      title="Onde o Karaf roda"
      description="Direto no Windows, numa distribuição Linux do WSL 2 ou dentro de um container Docker."
      actions={
        <div role="group" aria-label="Onde o Karaf roda" className="inline-flex items-center gap-1 p-1 bg-muted/40 border border-border rounded-xl">
          {RUNTIMES.map((option) => (
            <button
              key={option.id}
              type="button"
              aria-pressed={runtime === option.id}
              onClick={() => setSettings((prev) => ({ ...prev, karafEnvironment: option.id }))}
              className={`h-8 px-3 rounded-lg text-xs font-semibold transition-colors flex items-center gap-1.5 cursor-pointer border ${
                runtime === option.id ? 'bg-card text-primary border-border' : 'border-transparent text-muted-foreground hover:text-foreground'
              }`}
            >
              {option.icon}
              {option.label}
            </button>
          ))}
        </div>
      }
    >
      {runtime === 'wsl' && <WslDistroField settings={settings} setSettings={setSettings} />}

      {runtime === 'docker' && (
        <SettingsField
          label="Container do Karaf"
          htmlFor="karaf-docker-container"
          hint={
            <>
              Vazio usa o container do ambiente ativo em {getAppPage('winthor').label}
              {active ? '' : ' (nenhum ativo agora)'}. O deploy por Maven não funciona em container: ele instala pelo Nexus.
            </>
          }
        >
          <input
            id="karaf-docker-container"
            value={settings.karafDockerContainer || ''}
            onChange={(e) => setSettings((prev) => ({ ...prev, karafDockerContainer: e.target.value }))}
            className={SETTINGS_INPUT_CLASS}
            placeholder={active ? `wta-${active}` : 'wta-develop'}
          />
        </SettingsField>
      )}
    </SettingsCard>
  );
};
