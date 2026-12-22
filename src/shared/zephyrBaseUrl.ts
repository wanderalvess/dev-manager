/** API do Zephyr Scale instalado no Jira Server/Data Center. */
export const ZEPHYR_SERVER_API = '/rest/atm/1.0';

/** Páginas do Jira que costumam vir junto quando o endereço é copiado do navegador. */
const JIRA_PAGE = /\/(?:rest|secure|browse|projects|plugins|issues|login\.jsp)(?:\/.*)?$/i;

/**
 * Endereço da API a partir do que foi preenchido em Configurações. Só com o endereço do Jira (ou o link de uma tela
 * dele), o servidor responde com a tela de login em vez de erro; aqui a parte que falta é completada, mantendo o
 * caminho da instalação (ex.: /jira). A API da nuvem (smartbear.com) e o que não é URL ficam como estão.
 */
export function resolveZephyrApiBase(input: string): string {
  const text = input.trim().replace(/\/+$/, '');
  let url: URL;
  try {
    url = new URL(text);
  } catch {
    return text;
  }
  if (/(?:^|\.)smartbear\.com$/i.test(url.hostname)) return text;
  const api = /^(.*?\/rest\/atm\/\d+(?:\.\d+)*)(?:\/|$)/i.exec(url.pathname);
  if (api) return `${url.origin}${api[1]}`;
  return `${url.origin}${url.pathname.replace(JIRA_PAGE, '').replace(/\/+$/, '')}${ZEPHYR_SERVER_API}`;
}
