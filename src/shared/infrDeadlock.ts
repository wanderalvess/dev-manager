/**
 * Impasse (deadlock) entre threads na subida do WTA: a telemetria do ferramenta-servidor e a carga dos módulos web travam
 * uma à outra, o winthor-core-data não publica o WinthorParam e o login fica em 404 para sempre (decisão 0004). É uma
 * corrida: a mesma configuração sobe numa vez e trava na outra, então a saída é reiniciar. Um impasse de monitores nunca se
 * desfaz sozinho, por isso reconhecê-lo dispensa esperar o prazo da subida.
 */
export interface WtaDeadlock {
  /** Threads presas uma na outra */
  threads: string[];
  /** Módulos do WinThor na pilha delas (ex.: ferramenta.servidor) */
  modules: string[];
}

/** Quantas vezes o Hub reinicia sozinho um WTA com impasse antes de desistir e avisar. */
export const DEADLOCK_MAX_RESTARTS = 2;
/** Espera entre a primeira resposta da raiz e a primeira consulta às threads, e entre uma consulta e outra */
export const DEADLOCK_FIRST_PROBE_S = 30;
export const DEADLOCK_PROBE_EVERY_S = 60;

const JDK_BIN = '/opt/pcsist/produtos/winthor-jdk/bin';

/**
 * Só leitura: acha o processo do Karaf e lê as threads com o jstack do JDK do WTA, que tem de rodar com o mesmo usuário do
 * processo. Devolve apenas o trecho do impasse; sem impasse (ou sem jstack), nada. Usa `$`: enviar em base64 ao wsl.exe.
 */
export function deadlockProbeScript(container: string): string {
  return [
    `c='${container}'`,
    `p=$(timeout 15 docker exec "$c" ${JDK_BIN}/jps -l 2>/dev/null | awk '/karaf\\.main/{print $1; exit}')`,
    `[ -n "$p" ] || exit 0`,
    `u=$(timeout 10 docker exec "$c" stat -c %u "/proc/$p" 2>/dev/null)`,
    `timeout 30 docker exec -u "\${u:-0}" "$c" ${JDK_BIN}/jstack "$p" 2>/dev/null | sed -n '/Java-level deadlock/,$p' | grep -E 'Java-level deadlock|^"|^Java stack information|at br\\.com\\.pcsist\\.' | head -n 120 | cut -c1-300`
  ].join('\n');
}

export function parseDeadlock(output: string): WtaDeadlock | undefined {
  if (!/Java-level deadlock/.test(output)) return undefined;
  const threads = [...new Set([...output.matchAll(/^"([^"]+)"/gm)].map((m) => m[1]))];
  const modules = [...new Set([...output.matchAll(/at br\.com\.pcsist\.winthor\.([a-z0-9]+(?:\.[a-z0-9]+)?)/g)].map((m) => m[1]))];
  return { threads, modules };
}

export function describeDeadlock(d: WtaDeadlock): string {
  const who = d.threads.length ? ` (${d.threads.slice(0, 3).join(' e ')})` : '';
  return `Dois módulos do WTA se travaram na subida${who}, e o login não sobe mais nesta execução.`;
}
