/**
 * O login do WTA já existe? Um GET dá 405 mesmo com o WTA pela metade (um servlet já no ar); só o POST com credencial
 * inválida prova que o serviço de autenticação carregou: ele responde 400/401/403 em vez de 404, 405 ou erro do servidor.
 */
export async function wtaLoginAnswers(httpPort: number): Promise<boolean> {
  try {
    const res = await fetch(`http://127.0.0.1:${httpPort}/winthor/autenticacao/v1/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ login: 'hub-check', senha: '0' }),
      signal: AbortSignal.timeout(8000)
    });
    return [200, 400, 401, 403, 422].includes(res.status);
  } catch {
    return false;
  }
}

/** Intervalo mínimo entre duas conferências enquanto o login não responde. */
export const LOGIN_RECHECK_MS = 20_000;

/**
 * Última resposta conhecida do login, para a leitura do ambiente que a tela repete a cada poucos segundos: confere em
 * segundo plano (um WTA travado gastaria o tempo limite inteiro) e, depois que respondeu, não pergunta de novo até a
 * porta fechar. `undefined`: ainda conferindo, ou a porta está fechada.
 */
export function createLoginWatch(probe: (port: number) => Promise<boolean> = wtaLoginAnswers, now: () => number = Date.now) {
  let port: number | undefined;
  let ready: boolean | undefined;
  let checkedAt = -Infinity;
  let round = 0;
  let pending = false;
  return (httpPort: number | undefined, httpOpen: boolean): boolean | undefined => {
    if (!httpPort || !httpOpen || httpPort !== port) {
      // O WTA parou ou mudou de porta: a resposta antiga não vale, nem a da conferência em andamento
      port = httpOpen ? httpPort : undefined;
      ready = undefined;
      checkedAt = -Infinity;
      pending = false;
      round += 1;
      if (!httpPort || !httpOpen) return undefined;
    }
    if (!ready && !pending && now() - checkedAt >= LOGIN_RECHECK_MS) {
      const mine = round;
      pending = true;
      void probe(httpPort).then((ok) => {
        if (mine !== round) return;
        ready = ok;
        checkedAt = now();
        pending = false;
      });
    }
    return ready;
  };
}
