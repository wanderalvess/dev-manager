/**
 * "Por que caiu?": junta o que o check já lê de um container parado (código de saída, OOMKilled, hora, linhas do
 * entrypoint e do tail, nível de log do WTA, e o estado do Oracle do mesmo ambiente) num veredito e um próximo passo.
 * Função pura: uma linha da tabela do plano por caso.
 */
import { stuckBundles, type InfrContainerCheck } from './infrEnvCheck';
import { oracleBootFailure } from './infrOracleBoot';

export interface InfrExitCause {
  /** Frase curta: o que aconteceu */
  verdict: string;
  /** O que fazer agora */
  next: string;
  /** false = o Hub não reconheceu a causa e só mostra o que leu */
  known: boolean;
  /** Id do item do catálogo de falhas conhecidas, quando há */
  catalogId?: number;
  /** Basta `docker start` (o botão de ligar resolve) */
  startFixes?: boolean;
}

/** Oracle e WTA pararam com menos que isto de diferença: foi o Docker/WSL, não um deles. */
const SAME_STOP_MS = 2 * 60000;

const TAIL_ERROR = /^tail: .*(?:Bad file descriptor|cannot seek)|has been replaced;\s+following new file/im;
const SIGTERM = /SIGTERM received|Stopping container/i;
const REQUIRED_VAR = /Vari[aá]vel obrigat[oó]ria '([^']*)'/i;

/** Nível de log que enche o disco e derruba o `tail -F` do entrypoint. */
export const isNoisyLogLevel = (level?: string): boolean => level === 'TRACE' || level === 'DEBUG';

const at = (iso?: string) => (iso ? Date.parse(iso) : NaN);

/**
 * Causa provável da parada de `c`. `oracle` é o container do banco do mesmo ambiente (para reconhecer o reinício do
 * Docker/WSL). Devolve `undefined` quando o container não parou (rodando, reiniciando ou sem dados da parada).
 */
export function exitCause(c: InfrContainerCheck | undefined, oracle?: InfrContainerCheck): InfrExitCause | undefined {
  if (!c?.exists || c.state === 'running' || c.state === 'restarting' || c.state === 'created') return undefined;
  if (c.exitCode === undefined) return undefined;
  const text = [...(c.entryLines ?? []), ...c.logTail].join('\n');

  if (c.exitCode === 137 && c.oomKilled)
    return { verdict: 'O kernel matou o container por falta de memória (OOMKilled).', next: 'Veja a memória do WSL (free -m) e pare um ambiente que não está em uso, ou aumente memory= no .wslconfig.', known: true, catalogId: 11 };

  if (c.exitCode === 137 && SIGTERM.test(text))
    return { verdict: 'Parada manual: o log mostra SIGTERM e não houve falta de memória (docker stop).', next: 'Ligue de novo com docker start (o banco primeiro).', known: true, catalogId: 11, startFixes: true };

  const required = REQUIRED_VAR.exec(text);
  if (c.exitCode === 1 && required)
    return {
      verdict: `Ambiente incompleto: a variável obrigatória ${required[1] || '(sem nome)'} não está definida e o entrypoint saiu.`,
      next: 'Recrie o container com o wta.env correto da versão (só o container deste ambiente).',
      known: true,
      catalogId: 16
    };

  if (c.exitCode === 1 && TAIL_ERROR.test(text)) {
    const level = c.logLevel;
    return {
      verdict: isNoisyLogLevel(level)
        ? `A rotação do log derrubou o container: o nível de log é ${level} e o tail do entrypoint perdeu o arquivo.`
        : 'O tail do entrypoint perdeu o arquivo de log e levou o container (rotação do log); o nível de log não foi lido.',
      next: isNoisyLogLevel(level)
        ? 'Troque log4j2.rootLogger.level para INFO com o comando "Baixar o nível de log do WTA" (para copiar) e ligue o WTA.'
        : 'Confira log4j2.rootLogger.level em etc/org.ops4j.pax.logging.cfg: com TRACE ou DEBUG troque para INFO.',
      known: true,
      catalogId: 14
    };
  }

  if (c.exitCode === 255 && oracle?.exists) {
    const mine = at(c.finishedAt);
    const db = at(oracle.finishedAt);
    if (Number.isFinite(mine) && Number.isFinite(db) && Math.abs(mine - db) <= SAME_STOP_MS)
      return { verdict: 'O banco do mesmo ambiente parou quase junto: foi o reinício do Docker ou do WSL.', next: 'Ligue de novo, o banco primeiro e o WTA depois que ele abrir.', known: true, startFixes: true };
  }

  // Conferido no wta-local: um docker stop comum termina assim, sem SIGTERM no log, porque o Karaf não sai no prazo
  const stop = c.exitCode === 137 && c.oomKilled === false ? ' Não faltou memória; um docker stop comum também termina com este código.' : '';
  // Quem encerrou o container continua desconhecido, mas a subida já tinha falhado no banco: ligar sem ver isso repete a falha
  const db = stuckBundles(c).length ? oracleBootFailure(c) : undefined;
  if (db)
    return {
      verdict: `Causa da parada não identificada (código de saída ${c.exitCode}), mas esta subida já tinha falhado antes: ${db.title} (${db.line}).${stop}`,
      next: db.kind === 'opening' ? 'Confira que o Oracle está aberto e só então ligue o WTA. Se repetir com o banco aberto, a porta ou o serviço do banco no wta.env está errado.' : db.next,
      known: false
    };

  return {
    verdict: `Causa não identificada (código de saída ${c.exitCode}).${stop}`,
    next: 'Veja o fim do log e as linhas do entrypoint abaixo; o relatório de suporte reúne o que o Hub leu.',
    known: false
  };
}
