import type { AppSettings, MonitoredPortConfig, PortStatus } from './types';

/** Porta padrão do portal. Também quer dizer "segue o endereço do WTA": só uma porta diferente desta é personalizada. */
export const DEFAULT_WEB_PORT = 8889;

type PortalSettings = Pick<AppSettings, 'webPort' | 'wtaUrl' | 'webPath' | 'monitoredPorts'>;
type PortList = (MonitoredPortConfig | PortStatus)[] | null;

export interface WebPortal {
  /** Sem barra no fim: http://localhost:8889 */
  origin: string;
  port: number;
  /** A porta antiga do portal aponta para outro lugar que não o endereço do WTA: vale a porta até a pessoa aceitar a troca. */
  conflict: boolean;
}

/** Aceita "localhost:8889" sem o http://. Endereço incompleto ou de outro protocolo devolve null. */
function parseWtaUrl(raw: string | undefined): URL | null {
  const text = raw?.trim();
  if (!text) return null;
  try {
    const url = new URL(/^[a-z][a-z\d+.-]*:\/\//i.test(text) ? text : `http://${text}`);
    return url.protocol === 'http:' || url.protocol === 'https:' ? url : null;
  } catch {
    return null;
  }
}

const urlPort = (url: URL): number => Number(url.port) || (url.protocol === 'https:' ? 443 : 80);

/** Primeira porta monitorada rotulada como Web, HTTP ou Portal. */
function monitoredWebPort(ports: PortList | undefined): number | undefined {
  if (!Array.isArray(ports)) return undefined;
  const web = ports.find(
    (p) => p && (p as MonitoredPortConfig).enabled !== false && typeof p.label === 'string' && /web|http|portal/i.test(p.label)
  );
  return web && web.port > 0 ? Number(web.port) : undefined;
}

/**
 * Onde o portal web abre. O dono é o endereço do WTA; uma porta personalizada gravada antes disso continua valendo
 * (em localhost) enquanto divergir dele. Sem endereço do WTA: porta gravada, porta monitorada do portal ou 8889.
 */
export function resolveWebPortal(settings?: PortalSettings | null, monitoredPorts?: PortList): WebPortal {
  const saved = Number(settings?.webPort) > 0 ? Number(settings?.webPort) : undefined;
  const custom = saved === DEFAULT_WEB_PORT ? undefined : saved;
  const wta = parseWtaUrl(settings?.wtaUrl);
  if (wta && (custom === undefined || custom === urlPort(wta))) return { origin: wta.origin, port: urlPort(wta), conflict: false };
  const port = saved ?? monitoredWebPort(monitoredPorts || settings?.monitoredPorts) ?? DEFAULT_WEB_PORT;
  return { origin: `http://localhost:${port}`, port, conflict: wta !== null };
}

/** Porta a gravar junto com um novo endereço do WTA: quem já seguia o endereço continua seguindo; a personalizada fica. */
export function webPortForNewWtaUrl(settings: PortalSettings): number | undefined {
  const wta = parseWtaUrl(settings.wtaUrl);
  return wta && settings.webPort === urlPort(wta) ? DEFAULT_WEB_PORT : settings.webPort;
}

/** Porta HTTP do portal web, para mostrar na tela. */
export function getWebPort(settings?: PortalSettings | null, monitoredPorts?: PortList): number {
  return resolveWebPortal(settings, monitoredPorts).port;
}

/** Endereço do portal web (ex: http://localhost:8889/web). `subPath` troca o caminho configurado. */
export function getWebUrl(settings?: PortalSettings | null, subPath: string = '', monitoredPorts?: PortList): string {
  const path = subPath || settings?.webPath || '';
  const normalized = path && !path.startsWith('/') ? `/${path}` : path;
  return `${resolveWebPortal(settings, monitoredPorts).origin}${normalized}`;
}
