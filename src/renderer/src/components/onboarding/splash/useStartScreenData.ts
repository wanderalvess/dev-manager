import { useCallback, useEffect, useState } from 'react';
import type { GitProjectInfo, SystemAppInfo, SystemMetrics } from '../../../../../shared/types';
import type { InfrEnvironment } from '../../../../../shared/infrWinthorVersion';
import type { UsageDays, UsageSummary } from '../../../../../shared/usageMetricsTypes';
import { emptyJiraToday, type JiraTodayReport } from '../../../../../shared/jiraToday';
import { computeImpact } from '../../../../../shared/usageImpact';
import { sanitizeBaselineOverrides } from '../../../../../shared/usageBaselines';
import { normalizeUserRole, type UserRole } from '../../../../../shared/userRole';
import { isValidCity, resolveStartCity, type WeatherReport } from '../../../../../shared/weather';
import { weekStart } from './startScreenUtils';

const METRICS_REFRESH_MS = 5000;
const REPO_COUNTS_DELAY_MS = 1200;
// Se o Jira estava ligado da última vez: a tela já abre no desenho certo, sem trocar de layout quando a resposta chega
const JIRA_EXPECTED_KEY = 'devManager:start:jiraConfigured';
const JIRA_FAILED = 'Não foi possível ler o Jira agora.';

const readJiraExpected = (): boolean => {
  try {
    return localStorage.getItem(JIRA_EXPECTED_KEY) === '1';
  } catch {
    return false;
  }
};

const writeJiraExpected = (configured: boolean): void => {
  try {
    localStorage.setItem(JIRA_EXPECTED_KEY, configured ? '1' : '0');
  } catch {
    // sem localStorage a tela só perde o palpite do layout
  }
};

export interface StartScreenWeek {
  summary: UsageSummary;
  /** Tempo economizado nos últimos 7 dias (mesma conta do Meu uso) */
  savedMs: number;
  /** Automações por dia, para as barras da semana quando o Jira não está ligado */
  days: UsageDays;
}

/**
 * Dados da tela de início: o PC, a semana no Hub, o Jira, os repositórios, os ambientes WinThor e o clima. Cada parte carrega sozinha e
 * falha sozinha (um cartão sem dado não derruba a abertura). CPU e memória se atualizam enquanto a tela está aberta.
 */
export function useStartScreenData(active: boolean) {
  const [jira, setJira] = useState<JiraTodayReport | null>(null);
  const [jiraExpected, setJiraExpected] = useState(readJiraExpected);
  const [projects, setProjects] = useState<GitProjectInfo[] | null>(null);
  const [repoCounts, setRepoCounts] = useState<Record<string, number> | null>(null);
  const [disabledModules, setDisabledModules] = useState<string[]>([]);
  const [userRole, setUserRole] = useState<UserRole | undefined>(undefined);
  const [appInfo, setAppInfo] = useState<SystemAppInfo | null>(null);
  const [metrics, setMetrics] = useState<SystemMetrics | null>(null);
  const [week, setWeek] = useState<StartScreenWeek | null>(null);
  const [usageOff, setUsageOff] = useState(false);
  const [envs, setEnvs] = useState<InfrEnvironment[] | null>(null);
  const [city, setCity] = useState('');
  const [weather, setWeather] = useState<WeatherReport | null>(null);
  const [weatherLoading, setWeatherLoading] = useState(false);

  const loadWeather = useCallback(async (c: string) => {
    if (!isValidCity(c) || !window.electronAPI?.getWeather) return;
    setWeatherLoading(true);
    try {
      setWeather(await window.electronAPI.getWeather(c));
    } finally {
      setWeatherLoading(false);
    }
  }, []);

  /** Guarda a resposta do Jira; uma chamada que falha vira erro na tela em vez de "lendo" para sempre. */
  const applyJira = useCallback((report: JiraTodayReport | null) => {
    if (report) {
      setJiraExpected(report.configured);
      writeJiraExpected(report.configured);
      setJira(report);
      return;
    }
    const expected = readJiraExpected();
    setJira(emptyJiraToday({ configured: expected, error: expected ? JIRA_FAILED : undefined }));
  }, []);

  useEffect(() => {
    if (!active) return;
    const api = window.electronAPI;
    let alive = true;
    const now = new Date();
    api?.getAppInfo?.().then((i) => alive && setAppInfo(i)).catch(() => undefined);
    api?.getSettings?.()
      .then(async (s) => {
        if (!alive) return;
        const startCity = resolveStartCity(s.startCity);
        setCity(startCity);
        setDisabledModules(s.disabledModules ?? []);
        setUserRole(normalizeUserRole(s.userRole));
        if (startCity) void loadWeather(startCity);
        if (s.usageMetricsEnabled === false) {
          setUsageOff(true);
          return;
        }
        const [summary, days] = await Promise.all([api.getUsageSummary({ from: weekStart(now) }), api.getUsageDays()]);
        if (alive) setWeek({ summary, days, savedMs: computeImpact(days, sanitizeBaselineOverrides(s.usageBaselines), now).week.savedMs });
      })
      .catch(() => undefined);
    if (api?.getJiraToday) {
      api
        .getJiraToday()
        .then((r) => alive && applyJira(r))
        .catch(() => alive && applyJira(null));
    } else {
      applyJira(null);
    }
    api?.listProjects?.()
      .then((r) => alive && setProjects(r))
      .catch(() => alive && setProjects([]));
    // A contagem roda um git status por repositório: espera a tela assentar para não disputar com a abertura
    const countsTimer = setTimeout(() => {
      api?.getGitUncommittedCounts?.()
        .then((c) => alive && setRepoCounts(c))
        .catch(() => undefined);
    }, REPO_COUNTS_DELAY_MS);
    api?.listInfrEnvironments?.()
      .then((r) => alive && setEnvs(r.success ? r.environments : []))
      .catch(() => alive && setEnvs([]));

    const readMetrics = () => api?.getSystemMetrics?.().then((m) => alive && setMetrics(m)).catch(() => undefined);
    readMetrics();
    const timer = setInterval(readMetrics, METRICS_REFRESH_MS);
    return () => {
      alive = false;
      clearInterval(timer);
      clearTimeout(countsTimer);
    };
  }, [active, loadWeather, applyJira]);

  /** Grava a cidade do clima (vazia desliga) e já consulta. */
  const saveCity = async (c: string): Promise<string | null> => {
    const value = c.trim();
    if (value && !isValidCity(value)) return 'Use só o nome da cidade (letras, ex.: Goiânia).';
    await window.electronAPI?.saveSettings?.({ startCity: value });
    setCity(value);
    setWeather(null);
    if (value) await loadWeather(value);
    return null;
  };

  /** Busca o Jira de novo, sem o cache de 5 minutos (botão "Tentar de novo"). */
  const reloadJira = () => {
    const read = window.electronAPI?.getJiraToday;
    if (!read) return;
    setJira(null);
    read(true)
      .then(applyJira)
      .catch(() => applyJira(null));
  };

  return { appInfo, metrics, week, usageOff, jira, jiraExpected, reloadJira, projects, repoCounts, disabledModules, userRole, envs, city, weather, weatherLoading, saveCity };
}

export type StartScreenData = ReturnType<typeof useStartScreenData>;
