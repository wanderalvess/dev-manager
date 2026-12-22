type ZephyrResponse = Pick<Response, 'status' | 'json'> & Partial<Pick<Response, 'headers' | 'text' | 'url'>>;

/** Resposta de sucesso que traz uma página (login, manutenção, proxy) no lugar dos dados da API. */
export const isHtmlResponse = (res: ZephyrResponse): boolean => /html/i.test(res.headers?.get?.('content-type') ?? '');

/** Diz o que veio no lugar dos dados: o título da página costuma revelar se é login, bloqueio ou manutenção. */
export async function describeHtmlPage(res: ZephyrResponse): Promise<string> {
  let body = '';
  try {
    body = (await res.text?.()) ?? '';
  } catch {
    body = '';
  }
  const title = (/<title[^>]*>([^<]*)<\/title>/i.exec(body)?.[1] ?? '').replace(/\s+/g, ' ').trim().slice(0, 120);
  // Só o caminho: a página de login pode levar dados na query
  const where = (res.url ?? '').split(/[?#]/)[0];
  // O corpo ajuda a diagnosticar e não leva o token (que vai no cabeçalho do pedido)
  console.error(`[EvidenceService] Zephyr respondeu HTTP ${res.status} com página HTML em ${where || '?'}`, body.slice(0, 1000) || '(corpo vazio)');
  return `O servidor respondeu com uma página da web no lugar dos dados do Zephyr (HTTP ${res.status}${title ? `, título "${title}"` : ''}).`;
}

const READ_HINT =
  'Costuma ser endereço errado, tela de login ou manutenção do Jira. Confira a URL e o token do Zephyr em Configurações › Integrações & Tokens e tente de novo.';

/** Lê o JSON da resposta; página HTML ou texto solto viram uma explicação, não um erro de sintaxe. */
export async function readZephyrJson<T>(res: ZephyrResponse): Promise<T> {
  if (isHtmlResponse(res)) throw new Error(`${await describeHtmlPage(res)} ${READ_HINT}`);
  try {
    return (await res.json()) as T;
  } catch {
    throw new Error(`O Zephyr respondeu num formato inesperado (HTTP ${res.status}). ${READ_HINT}`);
  }
}

/**
 * Leitura no Zephyr. Se vier uma página no lugar dos dados, repete uma vez como as outras leituras do Jira: sem os
 * cabeçalhos de navegador e sem os cookies da sessão do Electron. Só para GET: repetir um envio poderia duplicá-lo.
 */
export async function getZephyr(fetchImpl: typeof fetch, url: string, headers: Record<string, string>): Promise<Response> {
  const first = await fetchImpl(url, { headers });
  if (!first.ok || !isHtmlResponse(first)) return first;
  const plain = { Accept: headers.Accept, Authorization: headers.Authorization };
  const second = await fetchImpl(url, { headers: plain, credentials: 'omit' }).catch(() => null);
  return second && !isHtmlResponse(second) ? second : first;
}
