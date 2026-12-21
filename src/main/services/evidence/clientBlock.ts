/**
 * User-Agents de reserva para o Jira e o Zephyr (que fica no mesmo servidor). O do navegador passa pelo Cloudflare, mas o
 * Jira recusa upload multipart com "XSRF check failed"; um UA de cliente de API passa no Jira, mas alguns Cloudflare o
 * bloqueiam. Por isso se tenta cada um em ordem e se fica com o primeiro que funciona.
 */
export const CLIENT_FALLBACK_USER_AGENTS: readonly string[] = ['curl/8.4.0', 'Apache-HttpClient/4.5.14 (Java/17.0.9)'];

/** A recusa veio da proteção XSRF do Jira ou do bloqueio do Cloudflare: vale tentar outro User-Agent. */
export const isClientBlock = (status: number, detail: string): boolean => (status === 403 || status === 404) && /xsrf|cloudflare|attention required|blocked/i.test(detail);
